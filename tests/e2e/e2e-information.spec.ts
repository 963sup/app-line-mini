import { FieldValue } from 'firebase-admin/firestore'
import { register } from './e2e-registration.fixture'
import { gunzipSync } from 'node:zlib'
import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import '../../mocks/firebase/firebase-require-emulators.mock.ts'
import { adminFirestore } from '../../src/infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firebaseServerEnvironment } from '../../src/infrastructure/integrations/firebase-admin/firebase-admin-environment.server.ts'
import {
  discardObject,
  stageRepositoryFile,
} from '../../src/infrastructure/integrations/firebase-admin/storage/firebase-admin-objects.server.ts'
import { firestoreFiles } from '../../src/bootstrap/dependencies/content/firestore/content-files.server.ts'
import { firestoreRepositoryScope } from '../../src/bootstrap/operations/repository/repository-access.server.ts'
import { writeFileForActor } from '../../src/bootstrap/operations/content/file/content-write-file.server.ts'
import { parseWriteFileInput } from '../../src/contexts/operations/contracts/resource-write-file-input.schema.ts'
import { publishRepositoryFile } from '../../src/contexts/operations/contracts/resource-application.api.ts'
import { api, callOperation, login, repositoryOwnerName } from './e2e-actors.fixture'

async function workspace(page: Page) {
  const ownerId = await login(page, 'Local owner')
  await page.goto('about:blank')
  await repositoryOwnerName(ownerId)
  const created = await api(page, '/api/user/repos', {
    name: 'info-' + randomUUID().slice(0, 8),
    requestId: randomUUID(),
  })
  expect(created.code).toBe(201)
  const repositoryId: string = created.body.repository.id
  const upload = (text: string, fields: Record<string, string>) => {
    const data = new FormData()
    for (const [key, value] of Object.entries({
      repositoryId,
      requestId: randomUUID(),
      expectedSubject: ownerId,
      ...fields,
    }))
      data.set(key, value)
    data.set('file', new File([text], 'evidence.txt'))
    return writeFileForActor({ subject: ownerId }, parseWriteFileInput(data))
  }
  return {
    ownerId,
    repositoryId,
    name: String(created.body.repository.name),
    upload,
    reader: firestoreFiles(adminFirestore()).reader(repositoryId, ownerId),
  }
}

// Inspect the actual per-repository bucket prefix. A revision count cannot detect a leaked upload.
async function objects(repositoryId: string) {
  const env = firebaseServerEnvironment()
  if (env.mode !== 'emulator') throw Error('Storage emulator required')
  const url = new URL('http://' + env.storage + '/storage/v1/b/' + env.bucket + '/o')
  url.searchParams.set('prefix', 'repositories/' + repositoryId + '/revisions/')
  const response = await fetch(url, {
    headers: { authorization: 'Bearer owner' },
    redirect: 'error',
  })
  expect(response.status).toBe(200)
  const result: { items?: Array<{ name: string }>; nextPageToken?: string } = await response.json()
  expect(result.nextPageToken).toBeUndefined()
  return (result.items ?? []).map((item) => item.name).sort()
}

function download(page: Page, repositoryId: string, fileId: string, revisionId: string) {
  return page.request.get(
    '/api/repository/files/download?' + new URLSearchParams({ repositoryId, fileId, revisionId }),
  )
}

test('lost publication acknowledgement and competing revisions retain only committed objects', async ({
  page,
}) => {
  const { ownerId, repositoryId, upload, reader } = await workspace(page)
  const create = { action: 'create', title: 'Proof', requestId: randomUUID() } as const
  expect(await upload('original', { ...create, expectedSubject: randomUUID() })).toEqual({
    status: 'forbidden',
  })
  expect(await reader.list()).toEqual([])
  expect(await objects(repositoryId)).toEqual([])
  const subject = ownerId
  await expect(
    publishRepositoryFile(create, {
      access: () => firestoreRepositoryScope(subject, repositoryId),
      stage: () => stageRepositoryFile(repositoryId, new File(['original'], 'evidence.txt')),
      writer: (target) => async (command) => {
        const receipt = await firestoreFiles(adminFirestore()).writer({
          ...target,
          subject,
          repositoryId,
        })(command)
        expect(receipt).toBeDefined()
        throw Error('acknowledgement lost after commit')
      },
      discard: discardObject,
    }),
  ).rejects.toThrow('acknowledgement lost after commit')
  const committed = await objects(repositoryId)
  expect(committed).toHaveLength(1)
  const first = await upload('original', create)
  if (first.status !== 'ok') throw Error(first.status)
  expect(first.version).toBe(1)
  expect(await upload('changed', create)).toEqual({ status: 'conflict' })
  expect(await objects(repositoryId)).toEqual(committed)
  const second = await upload('other', { action: 'create', title: 'Second' })
  if (second.status !== 'ok') throw Error(second.status)
  const attempts = ['red', 'blue'].map((text) => ({
    text,
    fields: {
      action: 'revise',
      fileId: first.fileId,
      expectedVersion: '1',
      requestId: randomUUID(),
    },
  }))
  const results = await Promise.all(attempts.map(({ text, fields }) => upload(text, fields)))
  expect(results.map((r) => r.status).sort()).toEqual(['conflict', 'ok'])
  const index = results.findIndex((r) => r.status === 'ok')
  const winner = results[index]
  if (winner.status !== 'ok') throw Error(winner.status)
  const { text, fields } = attempts[index]
  expect(await upload(text, fields)).toEqual(winner)
  expect(await upload(text, { ...fields, fileId: second.fileId })).toEqual({ status: 'conflict' })
  const history = await reader.history(first.fileId)
  const other = await reader.history(second.fileId)
  expect(history).toMatchObject([
    { id: winner.revisionId, version: 2 },
    { id: first.revisionId, version: 1 },
  ])
  expect(other).toMatchObject([{ id: second.revisionId, version: 1 }])
  expect(await objects(repositoryId)).toEqual(
    [...history, ...other].map((r) => r.file?.path ?? '').sort(),
  )
  for (const [id, bytes] of [
    [first.revisionId, 'original'],
    [winner.revisionId, text],
  ]) {
    const response = await download(page, repositoryId, first.fileId, id)
    expect(response.status()).toBe(200)
    expect(await response.text()).toBe(bytes)
  }
})

test('pinned knowledge follows current access and a revoked in-flight writer leaves no revision', async ({
  page,
  browser,
}) => {
  const { ownerId, repositoryId, upload, reader } = await workspace(page)
  const peer = await browser.newPage()
  try {
    const uid = await login(peer, 'Local developer')
    const changeRole = (version: number, role: 'write' | null) =>
      callOperation(page, 'access', {
        action: 'set-role',
        ownerId,
        repositoryId,
        uid,
        role,
        version,
      })
    expect((await changeRole(0, 'write')).status).toBe('ok')
    const first = await upload('original', { action: 'create', title: 'Source' })
    if (first.status !== 'ok') throw Error(first.status)
    const { fileId, revisionId } = first
    const evidence = { fileId, revisionId }
    const scope = { ownerId, repositoryId, id: randomUUID() }
    const knowledge = (actor: Page, input: object) =>
      api(actor, '/api/knowledge/entries', { ...scope, ...input })
    const draft = { action: 'draft', title: 'Finding', claim: 'First edition', evidence }
    expect(
      await knowledge(page, { ...draft, evidence: { fileId: randomUUID(), revisionId } }),
    ).toMatchObject({ code: 400, body: { status: 'invalid' } })
    expect(await knowledge(page, draft)).toMatchObject({
      code: 200,
      body: { record: { version: 1, evidence } },
    })
    const read = { action: 'read' }
    expect((await knowledge(peer, read)).code).toBe(404)
    expect((await knowledge(page, { action: 'verify', version: 1 })).code).toBe(200)
    expect(
      await upload('replacement', { action: 'revise', fileId, expectedVersion: '1' }),
    ).toMatchObject({ status: 'ok', version: 2 })
    expect((await knowledge(page, { action: 'publish', version: 2 })).code).toBe(200)
    const published = { code: 200, body: { record: { state: 'published', version: 3, evidence } } }
    expect(await knowledge(peer, read)).toMatchObject(published)
    const pinned = await download(peer, repositoryId, fileId, revisionId)
    expect(pinned.status()).toBe(200)
    expect(await pinned.text()).toBe('original')
    const before = await objects(repositoryId)
    const denied = await publishRepositoryFile(
      { action: 'revise', fileId, requestId: randomUUID(), expectedVersion: 2 },
      {
        access: () => firestoreRepositoryScope(uid, repositoryId),
        stage: async () => {
          const object = await stageRepositoryFile(
            repositoryId,
            new File(['rejected'], 'evidence.txt'),
          )
          expect((await changeRole(1, null)).status).toBe('ok')
          return object
        },
        writer: (target) =>
          firestoreFiles(adminFirestore()).writer({ ...target, subject: uid, repositoryId }),
        discard: discardObject,
      },
    )
    expect(denied).toEqual({ status: 'conflict' })
    expect(await objects(repositoryId)).toEqual(before)
    expect(await reader.history(fileId)).toMatchObject([{ version: 2 }, { version: 1 }])
    expect(await knowledge(peer, read)).toEqual({ code: 404, body: { status: 'not-found' } })
    expect((await download(peer, repositoryId, fileId, revisionId)).status()).toBe(404)
    expect(await knowledge(page, read)).toMatchObject(published)
    expect((await knowledge(page, { action: 'withdraw', version: 3 })).code).toBe(200)
    expect((await knowledge(page, read)).code).toBe(404)
    expect(await objects(repositoryId)).toEqual(before)
  } finally {
    await peer.close()
  }
})

test('issue list and detail keep the linked edition and omit a mismatched historical file', async ({
  page,
}) => {
  const { manageIssueEvidenceForActor } =
    await import('../../src/bootstrap/operations/repository/issue/repository-manage-issue-evidence.server.ts')
  const { stableTupleKey } =
    await import('../../src/infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts')
  const { ownerId, repositoryId, upload, name } = await workspace(page)
  const path = '/api/repos/' + (await repositoryOwnerName(ownerId)) + '/' + name + '/issues'
  const created = await api(page, path, { title: 'Review evidence', requestId: randomUUID() })
  expect(created.code).toBe(201)
  const issueId: string = created.body.id
  const original = await upload('pinned', { action: 'create', title: 'Record' })
  const other = await upload('unrelated', { action: 'create', title: 'Other' })
  if (original.status !== 'ok' || other.status !== 'ok') throw Error('Expected two uploaded files')
  const link = (fileId: string, revisionId: string) =>
    manageIssueEvidenceForActor(
      { subject: ownerId },
      {
        subject: ownerId,
        action: 'link',
        repositoryId,
        issueId,
        fileId,
        revisionId,
      },
    )
  expect(await link(original.fileId, original.revisionId)).toEqual({ status: 'ok' })
  const latest = await upload('new edition', {
    action: 'revise',
    fileId: original.fileId,
    expectedVersion: '1',
  })
  if (latest.status !== 'ok') throw Error(latest.status)
  expect(await link(other.fileId, latest.revisionId)).toEqual({ status: 'conflict' })

  const invalidRevision = 'a/b'
  expect(await link(original.fileId, invalidRevision)).toEqual({ status: 'conflict' })

  // Only historical invalid evidence bypasses the writer. Each actual key proves refusal wrote nothing.
  const evidenceRows = [
    { repositoryId, issueId, fileId: other.fileId, revisionId: latest.revisionId },
    { repositoryId, issueId, fileId: original.fileId, revisionId: invalidRevision },
  ]
  const historical = adminFirestore().collection('issueEvidence')
  for (const row of evidenceRows) {
    await historical.doc(stableTupleKey([issueId, row.revisionId])).create(row)
  }
  const evidence = [
    { fileId: original.fileId, revisionId: original.revisionId, version: 1, title: 'Record' },
  ]
  for (const endpoint of [path, path + '/' + created.body.number]) {
    expect(await api(page, endpoint)).toMatchObject({
      code: 200,
      body: endpoint === path ? [{ id: issueId, evidence }] : { id: issueId, evidence },
    })
  }
  for (const row of evidenceRows) {
    expect((await historical.doc(stableTupleKey([issueId, row.revisionId])).get()).data()).toEqual(
      row,
    )
  }
})

test('the browser refreshes files after losing the upload response and reuses the same intent', async ({
  page,
}) => {
  const { ownerId, repositoryId, reader } = await workspace(page)
  const title = 'Evidence-' + randomUUID()
  await page.goto('/repositories/' + ownerId + '/' + repositoryId + '/content/files')
  await page.getByRole('button', { name: /^(Upload file|新增檔案)$/ }).click()
  const dialog = page.getByRole('dialog').filter({ has: page.locator('input[name="file"]') })
  await dialog.locator('input[name="title"]').fill(title)
  await dialog
    .locator('input[name="file"]')
    .setInputFiles({ name: 'proof.txt', mimeType: 'text/plain', buffer: Buffer.from('retained') })
  // Make exactly one real multipart response unavailable to the client after the server replies.
  let attempts = 0
  await page.route('**/*', async (route) => {
    const request = route.request()
    if (
      request.method() === 'POST' &&
      request.headers()['content-type']?.startsWith('multipart/form-data')
    ) {
      attempts++
      if (attempts === 1) {
        const response = await route.fetch()
        expect(response.ok()).toBe(true)
        await route.abort('failed')
        return
      }
    }
    await route.continue()
  })
  const send = dialog.locator('button[type="submit"]')
  await send.click()
  const link = page.getByText(title, { exact: true })
  await expect(link).toBeAttached()
  await expect(send).toBeEnabled()
  expect(attempts).toBe(1)
  const retained = await objects(repositoryId)
  expect(retained).toHaveLength(1)
  await send.click()
  await expect(dialog).toBeHidden()
  expect(attempts).toBe(2)
  await expect(link).toBeVisible()
  const files = await reader.list()
  expect(files).toMatchObject([{ title, version: 1 }])
  expect(await objects(repositoryId)).toEqual(retained)
  await link.click()
  await expect(
    page
      .locator('a[download],a[href*="/api/repository/files/download?"]')
      .filter({ hasText: 'proof.txt' }),
  ).toBeVisible()
})

test('the same actor and request in two repositories cannot cross-resolve identical filenames', async ({
  page,
}) => {
  const { ownerId, repositoryId, upload } = await workspace(page)
  const other = await api(page, '/api/user/repos', {
    name: 'other-' + randomUUID().slice(0, 8),
    requestId: randomUUID(),
  })
  expect(other.code).toBe(201)
  const secondId: string = other.body.repository.id
  const request = { action: 'create', title: 'Same title', requestId: randomUUID() }
  const first = await upload('one', request)
  const second = await upload('two', { ...request, repositoryId: secondId })
  if (first.status !== 'ok' || second.status !== 'ok') throw Error('Expected separate receipts')
  expect(first.fileId).not.toBe(second.fileId)
  expect(await (await download(page, repositoryId, first.fileId, first.revisionId)).text()).toBe(
    'one',
  )
  expect(await (await download(page, secondId, second.fileId, second.revisionId)).text()).toBe(
    'two',
  )
  expect((await download(page, secondId, first.fileId, first.revisionId)).status()).toBe(404)
  expect((await download(page, repositoryId, second.fileId, second.revisionId)).status()).toBe(404)
  expect(
    await api(page, '/api/knowledge/entries', {
      ownerId,
      repositoryId: secondId,
      id: randomUUID(),
      action: 'draft',
      title: 'Finding',
      claim: 'Wrong repository',
      evidence: { fileId: first.fileId, revisionId: first.revisionId },
    }),
  ).toMatchObject({ code: 400, body: { status: 'invalid' } })
})

test('named repository addresses share numbers, isolate readers and follow renames', async ({
  page,
  browser,
  request,
}) => {
  const { changeUsernameForActor } =
    await import('../../src/bootstrap/operations/account/username/account-username.server.ts')
  // This scenario renames an owner and grants access to a fork. Keep those grants local.
  const owner = await register(request)
  const subject = await login(page, owner.actor.name, owner.scope)
  await page.goto('about:blank')
  const username = 'acme-' + randomUUID().slice(0, 8)
  const target = { kind: 'User' as const, id: subject }
  const user = await adminFirestore().collection('users').doc(subject).get()
  const version = user.get('username')?.version ?? 0
  const claim = await changeUsernameForActor(
    { subject },
    { subject, target, username, expectedVersion: version, requestId: randomUUID() },
  )
  expect(claim.status).toBe('ok')
  const name = 'Work.' + randomUUID().slice(0, 8)
  const intent = { name, description: 'Initial notes', private: true, requestId: randomUUID() }
  const created = await api(page, '/api/user/repos', intent)
  expect(created.code).toBe(201)
  expect(created.body).toMatchObject({
    has_issues: true,
    has_wiki: true,
    has_projects: true,
    has_discussions: true,
    has_pages: false,
    has_pull_requests: true,
    allow_merge_commit: true,
    allow_update_branch: true,
    allow_forking: true,
    open_issues: 0,
    open_issues_count: 0,
    watchers: 0,
    watchers_count: 0,
    stargazers_count: 0,
    subscribers_count: 0,
    default_branch: 'main',
    visibility: 'private',
    created_at: expect.any(String),
    pushed_at: created.body.created_at,
    last_snapshot_at: null,
  })
  expect(await api(page, '/api/user/repos', intent)).toEqual(created)
  expect((await api(page, '/api/user/repos', { ...intent, description: 'conflict' })).code).toBe(
    409,
  )
  const directory = await api(page, '/api/user/repos?visibility=private&since=2000-01-01T00:00:00Z')
  expect(directory.body).toContainEqual(
    expect.objectContaining({
      name,
      default_branch: 'main',
      visibility: 'private',
      description: intent.description,
    }),
  )
  const id: string = created.body.repository.id
  const path = '/api/repos/' + username.toUpperCase() + '/' + name.toLowerCase()
  expect(await api(page, path)).toMatchObject({
    code: 200,
    body: {
      id,
      owner: { login: username, id: subject, type: 'User', node_id: 'User:' + subject },
      full_name: username + '/' + name,
      private: true,
      archived: false,
      description: intent.description,
      visibilityVersion: 0,
      pushed_at: created.body.created_at,
      last_snapshot_at: null,
      default_branch: 'main',
      created_at: expect.any(String),
    },
  })
  expect(created.body).toMatchObject({
    labels_url: '/api/repos/' + username + '/' + name + '/labels',
    milestones_url: '/api/repos/' + username + '/' + name + '/milestones',
    mirror_url: null,
    size: 0,
  })
  for (const relation of [
    '/labels',
    '/milestones',
    '/contributors',
    '/subscribers',
    '/stargazers',
  ]) {
    expect(await api(page, path + relation)).toMatchObject({ code: 200, body: [] })
    for (const query of ['?page=1&page=2', '?ownerId=other', '?per_page=101'])
      expect((await api(page, path + relation + query)).code).toBe(400)
  }
  const other = await browser.newPage()
  try {
    await login(other, 'Local developer')
    expect((await api(other, path)).code).toBe(404)
    for (const relation of [
      '/labels',
      '/milestones',
      '/contributors',
      '/subscribers',
      '/stargazers',
    ])
      expect((await api(other, path + relation)).code).toBe(404)
    expect((await api(other, path + '/issues')).code).toBe(404)
  } finally {
    await other.close()
  }
  const publication = (visible: boolean, visibilityVersion: number) =>
    api(page, path, { private: !visible, visibilityVersion }, 'PATCH')
  expect(await publication(true, 0)).toMatchObject({
    code: 200,
    body: { private: false, visibility: 'public', visibilityVersion: 1 },
  })
  expect((await publication(false, 0)).code).toBe(409)
  expect(await publication(false, 1)).toMatchObject({
    code: 200,
    body: { private: true, visibilityVersion: 2 },
  })
  const control = (action: string, fields: object = {}) =>
    api(page, path + '/version-control', { subject, action, requestId: randomUUID(), ...fields })
  const base = await control('initialize')
  expect(base.code).toBe(200)
  const expectedHeadCommitId = base.body.commitId
  const runs = await api(
    page,
    path + '/actions/runs?actor=' + username + '&status=success&head_sha=' + expectedHeadCommitId,
  )
  expect(runs).toMatchObject({ code: 200, body: { total_count: 0, workflow_runs: [] } })
  expect(
    (
      await control('create-branch', {
        name: 'feature',
        sourceBranch: 'main',
        expectedHeadCommitId,
      })
    ).code,
  ).toBe(200)
  const put = {
    subject,
    requestId: randomUUID(),
    branch: 'feature',
    expectedHeadCommitId,
    message: 'draft',
    content: 'draft',
  }
  const url = path + '/contents/temp'
  expect((await api(page, url, { ...put, resourceId: 'forged' }, 'PUT')).code).toBe(400)
  expect(
    (await api(page, url, { ...put, author: { name: 'Other', email: 'other@example.org' } }, 'PUT'))
      .code,
  ).toBe(403)
  const written = await api(page, url, put, 'PUT')
  expect(written.code).toBe(200)
  expect(await api(page, url, put, 'PUT')).toEqual(written)
  const remove = {
    subject,
    requestId: randomUUID(),
    branch: 'feature',
    expectedHeadCommitId: written.body.commitId,
    message: 'retire',
  }
  expect((await api(page, url, { ...remove, expectedHeadCommitId }, 'DELETE')).code).toBe(409)
  expect((await api(page, url, { ...remove, sha: 'stale' }, 'DELETE')).code).toBe(409)
  expect(written.body.content.sha).toBe(written.body.commitId)
  const retiredDoc = await api(page, url, remove, 'DELETE')
  expect(retiredDoc.code).toBe(200)
  expect(await api(page, url, remove, 'DELETE')).toEqual(retiredDoc)
  expect((await api(page, url + '?ref=feature')).code).toBe(404)
  const retained = await api(page, url + '?ref=' + written.body.commitId)
  expect(retained.body).toMatchObject({
    entry: { content: 'draft' },
    type: 'file',
    name: 'temp',
    sha: written.body.commitId,
    size: 5,
    encoding: 'base64',
    content: 'ZHJhZnQ=',
    git_url: null,
    download_url: null,
  })
  expect(retained.body._links.self).toBe(retained.body.url)
  expect(await api(page, retained.body.url)).toEqual(retained)
  const pushed = await control('push', {
    branch: 'feature',
    expectedHeadCommitId: retiredDoc.body.commitId,
    message: 'update',
    resourceId: 'guide',
    format: 'text',
    content: 'hello',
  })
  expect(pushed.code).toBe(200)
  expect((await api(page, path)).body.size).toBe(1)
  const canonical = '/api/repos/' + username + '/' + name
  expect(created.body).toMatchObject({
    archive_url: canonical + '/zipball/{ref}',
    assignees_url: canonical + '/assignees{/user}',
    comments_url: canonical + '/comments{/number}',
    deployments_url: canonical + '/deployments',
    downloads_url: canonical + '/releases',
    events_url: canonical + '/events',
    hooks_url: canonical + '/hooks',
    issue_events_url: canonical + '/issues/events{/number}',
    languages_url: canonical + '/languages',
    merges_url: canonical + '/merges',
    notifications_url: canonical + '/notifications{?since,all,participating}',
    releases_url: canonical + '/releases{/id}',
    statuses_url: canonical + '/statuses/{sha}',
    subscription_url: canonical + '/subscription',
    teams_url: canonical + '/teams',
  })
  expect((await api(page, path + '/notifications?is_done=true&all=true')).code).toBe(200)
  const relations = [
    'assignees',
    'teams',
    'events',
    'issues/events',
    'comments',
    'deployments',
    'hooks',
    'languages',
    'notifications',
    'releases',
    'subscription',
    'commits/feature/statuses',
  ]
  for (const resource of relations) {
    const expected = resource === 'subscription' ? 404 : 200
    expect((await api(page, path + '/' + resource)).code, resource).toBe(expected)
    expect((await api(page, path + '/' + resource + '?ownerId=forged')).code, resource).toBe(400)
  }
  const foreign = await browser.newPage()
  try {
    await login(foreign, 'Local developer')
    expect(
      (
        await foreign.request.put(path + '/notifications', {
          headers: { origin: 'http://127.0.0.1:15873' },
          data: {},
        })
      ).status(),
    ).toBe(404)
    for (const resource of [
      ...relations,
      'zipball/feature',
      'tarball/feature',
      'commits/feature/comments',
    ]) {
      expect((await foreign.request.get(path + '/' + resource)).status(), resource).toBe(404)
    }
  } finally {
    await foreign.close()
  }
  expect((await api(page, path + '/languages')).body).toEqual({})
  const headers = { origin: 'http://127.0.0.1:15873' }
  const archiveRedirect = await page.request.get(path + '/zipball/feature', { maxRedirects: 0 })
  expect(archiveRedirect.status()).toBe(302)
  expect(archiveRedirect.headers()['location']).toBe(
    canonical + '/zipball/' + pushed.body.commitId + '?download=1',
  )
  const archive = await page.request.get(path + '/zipball/feature')
  expect(archive.status()).toBe(200)
  const { unzipSync } = await import('fflate')
  expect(new TextDecoder().decode(unzipSync(await archive.body())['guide'])).toBe('hello')
  for (const [resource, collection, fields] of [
    [
      'statuses/' + pushed.body.commitId,
      'commits/feature/statuses',
      { state: 'success', context: 'review' },
    ],
    [
      'commits/' + pushed.body.commitId + '/comments',
      'comments',
      { body: 'Verified', path: 'guide', line: 1 },
    ],
    [
      'deployments',
      'deployments',
      {
        ref: 'feature',
        environment: 'preview',
        auto_merge: false,
        required_contexts: ['review'],
        transient_environment: true,
        payload: 'preview inventory',
      },
    ],
    ['hooks', 'hooks', { active: false, config: { url: 'https://example.org/events' } }],
    [
      'releases',
      'releases',
      {
        tag_name: 'v1',
        target_commitish: 'feature',
        name: 'First',
        generate_release_notes: true,
        make_latest: 'true',
      },
    ],
  ] as const) {
    const body = { requestId: randomUUID(), ...fields }
    const saved = await api(page, path + '/' + resource, body)
    expect(saved.code, resource).toBe(201)
    expect(await api(page, path + '/' + resource, body)).toEqual(saved)
    if (collection !== 'hooks') expect(saved.body.node_id).toEqual(expect.any(String))
    if (collection !== 'releases') expect(saved.body.updated_at).toBe(saved.body.created_at)
    if (collection === 'commits/feature/statuses') {
      expect(saved.body).toMatchObject({
        url: new URL(canonical + '/statuses/' + pushed.body.commitId, 'http://127.0.0.1:15873')
          .href,
        creator: { id: subject, login: username },
        avatar_url: expect.any(String),
        sha: pushed.body.commitId,
      })
      expect(saved.body.avatar_url).toBe(saved.body.creator.avatar_url)
    }
    if (collection === 'deployments') expect(saved.body.repository_url).toBe(canonical)
    if (collection === 'releases') {
      expect(saved.body.zipball_url).toBe(canonical + '/zipball/' + pushed.body.commitId)
      expect(saved.body).toMatchObject({
        author: { login: username },
        assets: [],
        body: expect.stringContaining('update'),
        make_latest: 'true',
        tarball_url: canonical + '/tarball/' + pushed.body.commitId,
      })
      const archiveTar = await page.request.get(saved.body.tarball_url)
      expect(archiveTar.headers()['content-type']).toBe('application/gzip')
      expect(
        gunzipSync(await archiveTar.body())
          .subarray(257, 262)
          .toString(),
      ).toBe('ustar')
    }
    const { status: _status, ...projection } = saved.body
    expect((await api(page, path + '/' + collection)).body).toContainEqual(
      expect.objectContaining(projection),
    )
  }
  const revisionData = await api(page, path + '/commits/feature')
  expect(revisionData).toMatchObject({
    code: 200,
    body: {
      sha: pushed.body.commitId,
      author: { login: username },
      commit: { comment_count: 1, tree: { sha: pushed.body.commitId } },
      parents: [{ sha: retiredDoc.body.commitId }],
    },
  })
  expect((await api(page, path + '/commits?sha=feature&per_page=1')).body).toMatchObject([
    { sha: pushed.body.commitId, commit: { comment_count: 1 } },
  ])
  expect((await api(page, path + '/branches/feature')).body).toMatchObject({
    name: 'feature',
    commit: { sha: pushed.body.commitId },
    protected: false,
  })
  expect((await api(page, path + '/compare/main...feature?per_page=1')).body).toMatchObject({
    status: 'ahead',
    ahead_by: 3,
    behind_by: 0,
    base_commit: { sha: expectedHeadCommitId },
    merge_base_commit: { sha: expectedHeadCommitId },
  })
  const revisionComments = path + '/commits/feature/comments'
  expect((await api(page, revisionComments + '?per_page=1')).body).toEqual([
    expect.objectContaining({
      body: 'Verified',
      line: 1,
      path: 'guide',
      position: null,
      author_association: 'OWNER',
      user: expect.objectContaining({ login: username }),
    }),
  ])
  expect((await api(page, path + '/commits/main/comments')).body).toEqual([])
  expect((await api(page, revisionComments + '?per_page=1&page=2')).body).toEqual([])
  expect(
    (
      await api(page, revisionComments, {
        requestId: randomUUID(),
        body: 'outside',
        path: 'guide',
        line: 2,
      })
    ).code,
  ).toBe(400)
  expect(
    (
      await api(page, path + '/deployments', {
        requestId: randomUUID(),
        ref: 'feature',
        auto_merge: false,
        required_contexts: ['missing'],
      })
    ).code,
  ).toBe(409)
  expect(
    (
      await page.request.put(path + '/notifications', {
        headers,
        data: { last_read_at: 'invalid' },
      })
    ).status(),
  ).toBe(400)
  const marked = await page.request.put(path + '/notifications', { headers, data: {} })
  expect(marked.status()).toBe(205)
  expect(await marked.text()).toBe('')
  const dispatch = await api(page, path + '/actions/workflows/snapshot-inventory/dispatches', {
    subject,
    requestId: randomUUID(),
    ref: 'feature',
    inputs: { expectedHeadCommitId: pushed.body.commitId },
    return_run_details: true,
  })
  expect(dispatch.code).toBe(200)
  const runPath = path + '/actions/runs/' + dispatch.body.workflow_run_id
  expect(await api(page, runPath)).toMatchObject({
    code: 200,
    body: {
      repository: { id },
      head_repository: { id },
      head_commit: { id: pushed.body.commitId },
      workflow_id: 'snapshot-inventory',
    },
  })
  const workflow = await api(page, path + '/actions/workflows/snapshot-inventory')
  expect(workflow).toMatchObject({
    code: 200,
    body: {
      id: 'snapshot-inventory',
      state: 'active',
      created_at: expect.any(String),
      updated_at: expect.any(String),
    },
  })
  const badge = await page.request.get(workflow.body.badge_url)
  expect(badge.headers()['content-type']).toContain('image/svg+xml')
  const rerun = await api(page, runPath + '/rerun', {
    subject,
    requestId: randomUUID(),
    expectedAttempt: 1,
  })
  expect(rerun).toEqual({ code: 201, body: {} })
  expect((await page.request.delete(runPath, { headers })).status()).toBe(204)
  expect((await api(page, runPath)).code).toBe(404)
  expect((await page.request.delete(runPath, { headers })).status()).toBe(404)
  expect((await api(page, created.body.downloads_url)).body).toEqual([
    expect.objectContaining({ zipball_url: canonical + '/zipball/' + pushed.body.commitId }),
  ])
  expect(
    (await api(page, path + '/subscription', { subscribed: true }, 'PUT')).body.subscribed,
  ).toBe(true)
  expect((await api(page, path + '/subscription')).body).toMatchObject({
    subscribed: true,
    url: new URL(canonical + '/subscription', 'http://127.0.0.1:15873').href,
    repository_url: new URL(canonical, 'http://127.0.0.1:15873').href,
    created_at: expect.any(String),
  })
  expect(
    (await api(page, path + '/subscription', { subscribed: false, ignored: true }, 'PUT')).body,
  ).toMatchObject({ subscribed: false, ignored: true })
  expect((await api(page, path + '/subscription')).body).toMatchObject({
    subscribed: false,
    ignored: true,
  })
  expect(
    (await api(page, path + '/subscription', { subscribed: false }, 'PUT')).body.subscribed,
  ).toBe(false)
  expect(
    (await api(page, path + '/merges', { base: 'main', head: 'feature', requestId: randomUUID() }))
      .code,
  ).toBe(409)
  expect(
    (
      await page.request.delete(path + '/subscription', {
        headers: { origin: 'http://127.0.0.1:15873' },
      })
    ).status(),
  ).toBe(204)
  const issue = { title: 'Concurrent work', requestId: randomUUID() }
  const pull = {
    subject,
    requestId: randomUUID(),
    base: 'main',
    expectedBaseCommitId: expectedHeadCommitId,
    head: 'feature',
    expectedHeadCommitId: pushed.body.commitId,
    title: 'Review',
  }
  const [i, p] = await Promise.all([
    api(page, path + '/issues', issue),
    api(page, path + '/pulls', pull),
  ])
  expect(i.code).toBe(201)
  const activity = await api(page, path + '/events')
  expect(activity.code).toBe(200)
  expect(activity.body).toEqual(
    expect.arrayContaining(
      ['IssuesEvent', 'PushEvent', 'PullRequestEvent'].map((type) =>
        expect.objectContaining({
          type,
          public: false,
          actor: expect.objectContaining({ login: username }),
          payload: expect.any(Object),
        }),
      ),
    ),
  )
  expect((await api(page, path + '/issues/events')).body).toContainEqual(
    expect.objectContaining({
      event: 'opened',
      issue_number: i.body.number,
      actor: expect.objectContaining({ login: username }),
      commit_id: null,
      commit_url: null,
    }),
  )
  expect(await api(page, '/api/user')).toMatchObject({
    code: 200,
    body: {
      id: subject,
      login: username,
      two_factor_authentication: false,
      disk_usage: expect.any(Number),
    },
  })
  expect((await api(page, path + '/contributors?anon=1')).body).toMatchObject([
    { login: username, contributions: 1 },
  ])
  expect((await api(page, path + '/contributors?page=2&per_page=1')).body).toEqual([])
  const projectTitle = 'Review ' + randomUUID().slice(0, 8)
  expect(
    await callOperation(page, 'createProject', {
      subject,
      title: projectTitle,
      requestId: randomUUID(),
    }),
  ).toMatchObject({ status: 'ok', project: { title: projectTitle } })
  const projects = '/api/users/' + username + '/projectsV2'
  const list = await api(page, projects + '?per_page=100')
  expect(list.code).toBe(200)
  const project = list.body.find((row: { title: string }) => row.title === projectTitle)
  expect(project).toBeDefined()
  const items = projects + '/' + project.number + '/items'
  const added = await api(page, items, {
    type: 'Issue',
    owner: username,
    repo: name,
    number: i.body.number,
  })
  expect(added.code).toBe(201)
  const removed = await page.request.delete(items + '/' + added.body.id, {
    headers: { origin: 'http://127.0.0.1:15873' },
    data: {},
  })
  expect(removed.status()).toBe(204)
  const commentsPath = path + '/issues/' + i.body.number + '/comments'
  expect(await api(page, commentsPath)).toEqual({ code: 200, body: [] })
  const commentCommand = { body: 'Reviewed', requestId: randomUUID() }
  const committedComment = await api(page, commentsPath, commentCommand)
  expect(committedComment).toMatchObject({
    code: 201,
    body: { id: expect.any(String), body: 'Reviewed' },
  })
  expect(await api(page, commentsPath, commentCommand)).toEqual(committedComment)
  expect(await api(page, commentsPath + '?per_page=1')).toMatchObject({
    code: 200,
    body: [{ id: committedComment.body.id, body: 'Reviewed' }],
  })
  expect(p.code).toBe(201)
  expect([i.body.number, p.body.number].sort((a, b) => a - b)).toEqual([1, 2])
  // The concurrent Issue can commit after the first Pull projection. Replay keeps the
  // same Pull receipt but reads the current repository after both writes have settled.
  const replay = structuredClone(p)
  const initialCount = p.body.base.repo.open_issues_count
  expect([1, 2]).toContain(initialCount)
  for (const endpoint of [replay.body.base, replay.body.head]) {
    expect(endpoint.repo.open_issues).toBe(initialCount)
    expect(endpoint.repo.open_issues_count).toBe(initialCount)
    endpoint.repo.open_issues = 2
    endpoint.repo.open_issues_count = 2
  }
  expect(await api(page, path + '/pulls', pull)).toEqual(replay)
  expect(p.body).toMatchObject({
    title: 'Review',
    user: { login: username },
    base: { ref: 'main' },
    head: { ref: 'feature' },
    commits: 3,
    state: 'open',
  })
  const pullPath = path + '/pulls/' + p.body.number
  const edit = { subject, requestId: randomUUID(), title: 'Revised', expectedRevision: 1 }
  expect((await api(page, pullPath, { ...edit, pull_number: '2' }, 'PATCH')).code).toBe(400)
  expect((await api(page, pullPath, { ...edit, base: 'moved' }, 'PATCH')).code).toBe(409)
  expect((await api(page, pullPath, { ...edit, base: 'main' }, 'PATCH')).code).toBe(200)
  expect((await api(page, pullPath, { ...edit, requestId: randomUUID() }, 'PATCH')).code).toBe(409)
  expect(await api(page, pullPath)).toMatchObject({
    code: 200,
    body: { pull: { request: { title: 'Revised' } } },
  })
  expect(
    (await api(page, path + '/merges', { base: 'main', head: 'feature', requestId: randomUUID() }))
      .code,
  ).toBe(201)
  expect((await api(page, path + '/languages')).body).toEqual({ Text: 5 })
  const fork = {
    subject,
    requestId: randomUUID(),
    branch: 'feature',
    expectedHeadCommitId: pushed.body.commitId,
    name: 'fork-' + name,
  }
  for (const sort of ['updated', 'popularity', 'long-running'])
    expect((await api(page, path + '/pulls?sort=' + sort)).code).toBe(200)
  expect((await api(page, path)).body).toMatchObject({
    forks_count: 0,
    forks: 0,
    network_count: 0,
    language: 'Text',
  })
  expect(
    (
      await api(page, path + '/forks', {
        ...fork,
        requestId: randomUUID(),
        default_branch_only: true,
      })
    ).code,
  ).toBe(409)
  const copy = await api(page, path + '/forks', fork)
  expect(copy).toMatchObject({ code: 202, body: { repositoryId: expect.any(String) } })
  expect(await api(page, path + '/forks', fork)).toEqual(copy)
  expect(copy.body).toMatchObject({
    id: copy.body.repositoryId,
    node_id: 'Repository:' + copy.body.repositoryId,
    name: fork.name,
    fork: true,
    private: true,
    default_branch: fork.branch,
  })
  expect((await api(page, path)).body).toMatchObject({ forks_count: 1, forks: 1, network_count: 1 })
  const childPath = '/api/repos/' + username + '/' + fork.name
  expect((await api(page, childPath)).body).toMatchObject({ forks_count: 0, network_count: 1 })
  const nested = await api(page, childPath + '/forks', {
    ...fork,
    name: 'nested-' + name,
    requestId: randomUUID(),
  })
  expect(nested.code).toBe(202)
  expect((await api(page, path)).body).toMatchObject({ forks_count: 1, network_count: 2 })
  expect((await api(page, childPath)).body).toMatchObject({ forks_count: 1, network_count: 2 })
  const viewer = await browser.newPage()
  try {
    const uid = await login(viewer, 'Local developer')
    const setCollaborator = async (
      repositoryId: string,
      accessVersion: number,
      role: 'write' | null,
    ) => {
      const result = await callOperation(page, 'access', {
        action: 'set-role',
        ownerId: subject,
        repositoryId,
        uid,
        role,
        version: accessVersion,
      })
      expect(result.status).toBe('ok')
    }
    await setCollaborator(copy.body.repositoryId, 0, 'write')
    expect(
      await callOperation(page, 'access', {
        action: 'grant-direct',
        ownerId: subject,
        repositoryId: nested.body.repositoryId,
        uid,
        version: 0,
      }),
    ).toMatchObject({ status: 'ok' })
    expect((await api(viewer, path)).code).toBe(404)
    expect((await api(viewer, childPath)).body).toMatchObject({ forks_count: 0, network_count: 1 })
    await setCollaborator(nested.body.repositoryId, 1, 'write')
    expect((await api(viewer, childPath)).body).toMatchObject({ forks_count: 1, network_count: 2 })
    await setCollaborator(nested.body.repositoryId, 2, null)
    expect((await api(viewer, childPath)).body).toMatchObject({ forks_count: 0, network_count: 1 })
    expect((await api(viewer, childPath + '/forks')).body).toEqual([])
  } finally {
    await viewer.close()
  }
  // A legacy public flag must never make an internal fork appear public.
  const forkDocument = adminFirestore().collection('repositories').doc(copy.body.repositoryId)
  const originalVisibility = (await forkDocument.get()).get('visibility')
  try {
    await forkDocument.update({ visibility: { visible: true, kind: 'internal', version: 1 } })
    expect((await api(page, path + '/forks')).body[0]).toMatchObject({
      repositoryId: copy.body.repositoryId,
      private: true,
    })
  } finally {
    await forkDocument.update({ visibility: originalVisibility ?? FieldValue.delete() })
  }
  for (const sort of ['stargazers', 'watchers'])
    expect((await api(page, path + '/forks?sort=' + sort)).body[0].repositoryId).toBe(
      copy.body.repositoryId,
    )
  expect((await api(page, path + '/issues', issue)).body.number).toBe(i.body.number)
  const classification = { subject, repositoryId: id, action: 'create', version: 0 }
  expect(
    await callOperation(page, 'label', {
      ...classification,
      id: randomUUID(),
      name: 'Ops',
      color: 'abcdef',
    }),
  ).toMatchObject({ status: 'ok' })
  expect(
    await callOperation(page, 'milestone', {
      ...classification,
      id: randomUUID(),
      title: 'Release',
    }),
  ).toMatchObject({ status: 'ok' })
  expect((await api(page, path + '/labels')).body).toMatchObject([
    { name: 'Ops', archived_at: null, archived_by: null, default: false },
  ])
  expect((await api(page, path + '/milestones?sort=completeness')).body).toMatchObject([
    { title: 'Release', number: 1, open_issues: 0, closed_issues: 0, creator: { login: username } },
  ])
  for (const [relation, fields] of [
    ['/labels', { name: 'Urgent', color: 'ff0000' }],
    ['/milestones', { title: 'Review', due_on: '2027-01-01' }],
  ] as const) {
    const body = { ...fields, requestId: randomUUID() }
    expect((await api(page, path + relation, { ...body, ownerId: 'spoof' })).code).toBe(400)
    const first = await api(page, path + relation, body)
    expect(first).toMatchObject({ code: 201, body: fields })
    expect((await api(page, first.body.url)).body).toMatchObject([
      { id: body.requestId, ...fields },
    ])
    expect(await api(page, path + relation, body)).toEqual(first)
    expect((await api(page, path + relation, { ...body, description: 'different' })).code).toBe(409)
  }
  const child = {
    title: 'Next',
    requestId: randomUUID(),
    labels: ['ops'],
    milestone: 1,
    status: 'In progress',
    parent_issue_id: i.body.id,
  }
  for (const invalid of [
    { labels: ['missing'] },
    { milestone: 99 },
    { parent_issue_id: randomUUID() },
  ])
    expect((await api(page, path + '/issues', { ...child, ...invalid })).code).toBe(409)
  const next = await api(page, path + '/issues', child)
  expect((await api(page, next.body.milestone.labels_url)).body).toMatchObject([{ name: 'Ops' }])
  expect(next).toMatchObject({
    code: 201,
    body: {
      number: 3,
      labels: [{ name: 'Ops' }],
      milestone: { number: 1, open_issues: 1 },
      workflow_status: 'In progress',
    },
  })
  expect((await api(page, path + '/issues', child)).body.id).toBe(next.body.id)
  expect((await api(page, path + '/issues', { ...child, status: 'Todo' })).code).toBe(409)
  expect((await api(page, path + '/issues/3')).body).toMatchObject({
    labels: [{ name: 'Ops' }],
    milestone: { number: 1 },
    workflow_status: 'In progress',
  })
  const revision = {
    title: child.title,
    body: '',
    expectedContentRevision: 1,
    status: 'In review',
    type: 'Risk',
    issue_field_values: [{ field_id: 'priority', value: 2 }],
  }
  expect((await api(page, path + '/issues/3', revision, 'PATCH')).code).toBe(200)
  expect((await api(page, path + '/issues/3', revision, 'PATCH')).code).toBe(409)
  expect((await api(page, path + '/issues/3')).body).toMatchObject({
    workflow_status: 'In review',
    type: 'Risk',
    issue_field_values: revision.issue_field_values,
    contentRevision: 2,
  })
  expect((await api(page, path + '/issues', child)).body.id).toBe(next.body.id)
  const patchIssue = (expectedVersion: number, fields: object) =>
    api(page, path + '/issues/3', { expectedVersion, ...fields }, 'PATCH')
  expect((await patchIssue(1, { labels: [], milestone: 99 })).code).toBe(409)
  expect((await api(page, path + '/issues/3')).body).toMatchObject({
    version: 1,
    labels: [{ name: 'Ops' }],
    milestone: { number: 1 },
  })
  expect(await patchIssue(1, { labels: [], milestone: null })).toMatchObject({
    code: 200,
    body: { version: 2, labels: [], milestone: null },
  })
  expect((await patchIssue(1, { labels: ['Ops'] })).code).toBe(409)
  expect(await patchIssue(2, { labels: ['ops'], milestone: 1 })).toMatchObject({
    code: 200,
    body: { version: 3, labels: [{ name: 'Ops' }], milestone: { number: 1, open_issues: 1 } },
  })
  expect((await api(page, path)).body).toMatchObject({ open_issues: 2, open_issues_count: 2 })
  const duplicate = { state: 'closed', state_reason: 'duplicate' }
  for (const targetId of [next.body.id, randomUUID()])
    expect((await patchIssue(3, { ...duplicate, duplicate_issue_id: targetId })).code).toBe(409)
  expect(await patchIssue(3, { ...duplicate, duplicate_issue_id: i.body.id })).toMatchObject({
    code: 200,
    body: { version: 4, duplicate_issue_id: i.body.id },
  })
  expect((await api(page, path + '/issues/3')).body.duplicate_issue_id).toBe(i.body.id)
  expect((await api(page, path)).body).toMatchObject({ open_issues: 1, open_issues_count: 1 })
  expect(await patchIssue(4, { state: 'open' })).toMatchObject({
    code: 200,
    body: { version: 5, duplicate_issue_id: null },
  })
  expect((await api(page, path + '?ref=%23' + p.body.number)).body.kind).toBe('pull')
  const currentVersion = (await api(page, path)).body.governanceVersion
  const changeExport = (enabled: boolean, expectedVersion: number) =>
    api(page, path, { has_downloads: enabled, expectedVersion }, 'PATCH')
  expect(await changeExport(false, currentVersion)).toMatchObject({
    code: 200,
    body: { has_downloads: false },
  })
  for (const kind of ['zipball', 'tarball']) {
    const archiveUrl = path + '/' + kind + '/' + pushed.body.commitId
    for (const suffix of ['', '?download=1'])
      expect((await page.request.get(archiveUrl + suffix, { maxRedirects: 0 })).status()).toBe(403)
  }
  expect((await changeExport(true, currentVersion)).code).toBe(409)
  expect((await changeExport(true, currentVersion + 1)).code).toBe(200)
  expect((await page.request.get(path + '/zipball/' + pushed.body.commitId)).status()).toBe(200)
  const countsBefore = (await api(page, '/api/user')).body
  const policyName = 'policy-' + name
  const policyIntent = {
    name: policyName,
    merge_commit_title: 'MERGE_MESSAGE',
    merge_commit_message: 'PR_BODY',
    is_template: true,
    has_downloads: false,
    has_issues: false,
    has_wiki: false,
    has_projects: false,
    has_discussions: false,
    allow_forking: false,
    has_pull_requests: false,
    allow_merge_commit: false,
    allow_update_branch: false,
    requestId: randomUUID(),
  }
  const policy = await api(page, '/api/user/repos', policyIntent)
  expect(policy).toMatchObject({
    code: 201,
    body: { has_issues: false, has_wiki: false, has_projects: false, has_discussions: false },
  })
  expect((await api(page, '/api/user')).body).toMatchObject({
    total_private_repos: countsBefore.total_private_repos + 1,
    owned_private_repos: countsBefore.owned_private_repos + 1,
    collaborators: countsBefore.collaborators,
  })
  const policyPath = '/api/repos/' + username + '/' + policyName
  expect(policy.body).toMatchObject({ is_template: true, has_downloads: false })
  expect((await api(page, policyPath)).body).toMatchObject({
    is_template: true,
    has_downloads: false,
  })
  expect((await api(page, '/api/user/repos', { ...policyIntent, is_template: false })).code).toBe(
    409,
  )
  const createWork = { title: 'Governed', requestId: randomUUID() }
  expect((await api(page, policyPath + '/issues', createWork)).code).toBe(409)
  expect((await api(page, '/api/user/repos', { ...policyIntent, has_issues: true })).code).toBe(409)
  expect(
    await api(
      page,
      policyPath,
      {
        has_issues: true,
        allow_forking: true,
        pull_request_creation_policy: 'collaborators_only',
        expectedVersion: 0,
      },
      'PATCH',
    ),
  ).toMatchObject({
    code: 200,
    body: {
      has_issues: true,
      has_projects: false,
      allow_forking: true,
      has_pull_requests: false,
      allow_merge_commit: false,
      allow_update_branch: false,
      merge_commit_title: 'MERGE_MESSAGE',
      merge_commit_message: 'PR_BODY',
      pull_request_creation_policy: 'collaborators_only',
      governanceVersion: 1,
    },
  })
  expect(
    (await api(page, policyPath, { has_issues: false, expectedVersion: 0 }, 'PATCH')).code,
  ).toBe(409)
  expect(await api(page, policyPath + '/issues', createWork)).toMatchObject({
    code: 201,
    body: { number: 1 },
  })
  expect(
    (await api(page, policyPath, { has_issues: false, expectedVersion: 1 }, 'PATCH')).code,
  ).toBe(200)
  expect((await api(page, policyPath + '/issues/1')).code).toBe(200)
  expect((await api(page, policyPath + '/issues', createWork)).code).toBe(201)
  expect(await api(page, '/api/user/repos', policyIntent)).toEqual(policy)
  const source = await api(page, '/api/user/repos', {
    name: 'source-' + name,
    requestId: randomUUID(),
  })
  expect(source.code).toBe(201)
  expect(
    (
      await api(
        page,
        '/api/repos/' +
          username +
          '/source-' +
          name +
          '?ref=' +
          encodeURIComponent(username + '/' + name + '#' + i.body.number),
      )
    ).body.kind,
  ).toBe('issue')
  expect(
    (
      await api(
        page,
        path,
        {
          name: 'new-' + name,
          description: 'Updated notes',
          homepage: 'https://example.org/source',
          expectedVersion: 999,
        },
        'PATCH',
      )
    ).code,
  ).toBe(409)
  expect(
    (
      await api(
        page,
        path,
        {
          name: 'new-' + name,
          description: 'Updated notes',
          homepage: 'https://example.org/source',
        },
        'PATCH',
      )
    ).code,
  ).toBe(200)
  expect((await api(page, '/api/user/repos?type=private')).body).toContainEqual(
    expect.objectContaining({
      name: 'new-' + name,
      description: 'Updated notes',
      homepage: 'https://example.org/source',
    }),
  )
  const redirect = await page.request.get(path + '/issues?state=open', { maxRedirects: 0 })
  expect(redirect.status()).toBe(307)
  expect(redirect.headers().location).toBe(
    '/api/repos/' + username + '/new-' + name + '/issues?state=open',
  )
  expect((await api(page, path + '/issues/' + i.body.number)).code).toBe(200)

  const destinationOwnerId = 'organization:' + randomUUID()
  const org = 'group-' + randomUUID().slice(0, 8)
  expect(
    (
      await callOperation(page, 'owners', {
        action: 'create',
        accountId: destinationOwnerId,
        name: org,
      })
    ).status,
  ).toBe('ok')
  expect(
    (
      await changeUsernameForActor(
        { subject },
        {
          subject,
          target: { kind: 'Organization', id: destinationOwnerId },
          username: org,
          expectedVersion: 0,
          requestId: randomUUID(),
        },
      )
    ).status,
  ).toBe('ok')
  const companyUrl = '/api/orgs/' + org
  const company = await api(page, companyUrl)
  const patchCompany = () =>
    page.request.patch(companyUrl, {
      headers: { ...headers, 'if-match': '"' + company.body.version + '"' },
      data: { description: 'Field operations', location: 'Taipei' },
    })
  const changedCompany = await patchCompany()
  expect(changedCompany.status()).toBe(200)
  expect(await changedCompany.json()).toMatchObject({
    description: 'Field operations',
    location: 'Taipei',
  })
  expect((await patchCompany()).status()).toBe(409)
  const companyCopy = {
    ...fork,
    organization: org,
    name: 'company-' + name,
    requestId: randomUUID(),
  }
  const companyPath = '/api/repos/' + username + '/new-' + name + '/forks'
  const companyFork = await api(page, companyPath, companyCopy)
  expect(companyFork).toMatchObject({
    code: 202,
    body: {
      fork: true,
      private: true,
      owner: { login: org, type: 'Organization' },
      full_name: org + '/' + companyCopy.name,
    },
  })
  expect(await api(page, companyPath, companyCopy)).toEqual(companyFork)
  expect((await api(page, companyPath, { ...companyCopy, organization: username })).code).toBe(404)
  expect((await api(page, companyPath)).body).toContainEqual(
    expect.objectContaining({
      id: companyFork.body.id,
      full_name: companyFork.body.full_name,
      private: true,
    }),
  )
  const { transferRepositoryForActor } =
    await import('../../src/bootstrap/operations/repository/repository/repository-repositories.server.ts')
  expect(
    (
      await transferRepositoryForActor(
        { subject },
        {
          subject,
          repositoryId: id,
          sourceOwnerId: subject,
          destinationOwnerId,
          requestId: randomUUID(),
        },
      )
    ).status,
  ).toBe('ok')
  expect((await api(page, path)).body.full_name).toBe(org + '/new-' + name)
  const old = '/' + username + '/' + name + '/issues/' + i.body.number
  await page.goto(old)
  await expect(
    page.getByRole('heading', { name: '#' + i.body.number + ' Concurrent work' }),
  ).toBeVisible()
  await expect
    .poll(() => new URL(page.url()).pathname)
    .toBe('/' + org + '/new-' + name + '/issues/' + i.body.number)
  await page.reload()
  await expect(
    page.getByRole('heading', { name: '#' + i.body.number + ' Concurrent work' }),
  ).toBeVisible()
  const replacement = await api(page, '/api/user/repos', {
    name,
    requestId: randomUUID(),
  })
  expect(replacement.code).toBe(201)
  expect((await api(page, path)).body.id).toBe(replacement.body.repository.id)
})
