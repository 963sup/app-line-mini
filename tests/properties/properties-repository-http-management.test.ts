import { transactionScopeBrand } from '../../src/core/transaction/transaction-scope.core.ts'
import { beforeEach, expect, it, vi } from 'vitest'
import {
  DELETE,
  PATCH,
} from '../../src/contexts/collaboration/adapters/inbound/http/repository/repository/manage-repository.http.server.ts'

const watch = vi.hoisted(() => vi.fn())
const versionResource = vi.hoisted(() => vi.fn())
const addressedRepositoryId = vi.hoisted(() => vi.fn(() => 'resolved'))
const manage = vi.hoisted(() => vi.fn(() => Promise.resolve({ status: 'ok' })))
vi.mock('../../src/bootstrap/bootstrap-public.server.ts', () => ({
  withPrincipal: (
    _request: Request,
    input: unknown,
    invoke: (actor: object, input: unknown) => unknown,
  ) => invoke({ subject: 'me' }, input),
}))
vi.mock('../../src/bootstrap/operations/account/account-public.server.ts', () => ({
  listAddressesForActor: () => ({
    status: 'ok',
    addresses: [
      { username: 'alice', slug: 'copy' },
      { username: 'alice', slug: 'copy' },
    ],
  }),
  slugsForActor: () => ({
    status: 'ok',
    username: 'alice',
    slug: 'demo',
    id: addressedRepositoryId(),
    ownerId: 'me',
  }),
}))
vi.mock('../../src/bootstrap/operations/repository/repository-public.server.ts', async () => ({
  forkPageForActor: (
    await import('../../src/bootstrap/operations/repository/version-control/repository-read-version-page.server.ts')
  ).forkPageForActor,
  manageRepositoryForActor: manage,
  publicationsForActor: () => ({ status: 'ok' }),
  repositorySubscriptionForActor: watch,
  readVersionResourceForActor: versionResource,
  readAddressForActor: (_actor: unknown, { repo }: { repo: string }) => ({
    status: 'ok',
    id: addressedRepositoryId(),
    owner: { id: 'me', login: 'alice' },
    name: repo,
    description: null,
    homepage: null,
    private: true,
    visibility: 'private',
    has_issues: true,
    has_wiki: true,
    has_projects: true,
    has_discussions: true,
    has_pages: false,
    mirror_url: null,
    size: 0,
    has_downloads: true,
    is_template: false,
    merge_commit_title: 'PR_TITLE',
    merge_commit_message: 'BLANK',
    pull_request_creation_policy: 'all',
    has_pull_requests: true,
    allow_merge_commit: true,
    allow_update_branch: true,
    allow_forking: true,
    created_at: new Date(0).toISOString(),
    updated_at: new Date(1).toISOString(),
    default_branch: 'main',
    fork: false,
    pushed_at: new Date(0).toISOString(),
    last_snapshot_at: null,
    open_issues: 0,
    open_issues_count: 0,
    forks: 0,
    forks_count: 0,
    network_count: 0,
    language: null,
    license: null,
    disabled: false,
    watchers: 0,
    watchers_count: 0,
    stargazers_count: 0,
    subscribers_count: 0,
    archived: false,
  }),
}))
beforeEach(() => manage.mockClear())

it('projects readable Firestore forks after sorting and pagination', async () => {
  const { listForks } =
    await import('../../src/contexts/collaboration/adapters/inbound/http/repository/version-control/version-control.http.server.ts')
  const fork = {
    repositoryId: 'fork-id',
    description: null,
    private: true,
    ownerId: 'me',
    name: 'copy',
    createdAt: 1000,
    updatedAt: 2000,
  }
  const callForks = () =>
    listForks({
      request: new Request('https://example.org/api/repos/alice/demo/forks?per_page=1&page=2'),
      params: { owner: 'alice', repo: 'demo' },
    })
  versionResource.mockResolvedValueOnce({
    status: 'ok',
    forks: [fork, { ...fork, repositoryId: 'newer-id', createdAt: 2000 }],
  })
  addressedRepositoryId.mockReturnValueOnce('616331d4-2df7-41d7-934e-5c64dc59bdb9')
  const response = await callForks()
  expect(response.status).toBe(200)
  expect(await response.json()).toMatchObject([
    {
      ...fork,
      full_name: 'alice/copy',
      url: '/api/repos/alice/copy',
      owner: { login: 'alice', id: 'me' },
      id: 'fork-id',
      node_id: 'Repository:fork-id',
      fork: true,
      created_at: '1970-01-01T00:00:01.000Z',
      updated_at: '1970-01-01T00:00:02.000Z',
    },
  ])

  versionResource.mockResolvedValueOnce({ status: 'forbidden' })
  addressedRepositoryId.mockReturnValueOnce('616331d4-2df7-41d7-934e-5c64dc59bdb9')
  const denied = await callForks()
  expect(denied.status).toBe(403)
  expect(await denied.json()).toMatchObject({ status: 'forbidden' })
})

function call(method: 'PATCH' | 'DELETE', body?: object) {
  return (method === 'PATCH' ? PATCH : DELETE)({
    request: new Request('https://example.org/api/repos/alice/demo', {
      method,
      body: JSON.stringify(body),
    }),
    params: { owner: 'alice', repo: 'demo' },
  })
}
it.each([
  { action: 'delete' },
  { name: 'new', id: 'other' },
  { archived: 'yes' },
  { name: 'a', archived: true },
  { organizationId: 'forge' },
  {},
])('refuses ambiguous or injected PATCH fields %j', async (body) => {
  expect((await call('PATCH', body)).status).toBe(400)
  expect(manage).not.toHaveBeenCalled()
})
it('binds rename to resolved identity and preserves optimistic version', async () => {
  expect((await call('PATCH', { name: 'new', expectedVersion: 3 })).status).toBe(200)
  expect(manage).toHaveBeenCalledWith(
    { subject: 'me' },
    { action: 'rename', target: { id: 'resolved', expectedVersion: 3 }, name: 'new' },
  )
})
it('deletes exactly the resolved resource without requiring JSON', async () => {
  const response = await call('DELETE')
  expect(response.status).toBe(204)
  expect(response.body).toBeNull()
  expect(manage).toHaveBeenCalledWith(
    { subject: 'me' },
    { action: 'delete', target: { id: 'resolved' } },
  )
})
it('does not translate a conflict to success', async () => {
  manage.mockResolvedValueOnce({ status: 'conflict' })
  expect((await call('DELETE', { expectedVersion: 3 })).status).toBe(409)
})
it('gives parse and authorization failures a public message without leaking input', async () => {
  const bad = await call('PATCH', { name: 'secret', action: 'delete' })
  expect(await bad.json()).toMatchObject({ message: 'Invalid request' })
  manage.mockResolvedValueOnce({ status: 'forbidden' })
  const denied = await call('PATCH', { name: 'secret' })
  expect(denied.status).toBe(403)
  expect(await denied.json()).toMatchObject({ message: 'Forbidden', status: 'forbidden' })
})
it('requires a version to combine archival with metadata and sends one mutation', async () => {
  expect((await call('PATCH', { description: 'notes', archived: true })).status).toBe(400)
  expect(manage).not.toHaveBeenCalled()
  expect(
    (await call('PATCH', { name: 'new', description: 'notes', archived: true, expectedVersion: 4 }))
      .status,
  ).toBe(200)
  expect(manage).toHaveBeenCalledTimes(1)
  expect(manage).toHaveBeenCalledWith(
    { subject: 'me' },
    {
      action: 'rename',
      name: 'new',
      description: 'notes',
      archived: true,
      target: { id: 'resolved', expectedVersion: 4 },
    },
  )
})

it('returns the authorized subscription window, including on replay, and hides absent watches', async () => {
  const { readSubscription, updateSubscription, deleteSubscription } =
    await import('../../src/contexts/collaboration/adapters/inbound/http/repository/repository/relations.http.server.ts')
  const { manageWatch } =
    await import('../../src/contexts/communication/application/notification-manage-watch.command.ts')
  type Watch = Awaited<ReturnType<Parameters<typeof manageWatch>[0]['read']>>
  let current: Watch
  let readable = true
  let now = 1000
  const save = vi.fn((value: Watch) => {
    current = value
  })
  watch.mockImplementation((actor, input) =>
    manageWatch(
      {
        unitOfWork: { run: (work) => work({ [transactionScopeBrand]: true }) },
        canRead: (_, id, subject) =>
          Promise.resolve(readable && id === 'resolved' && subject === 'me'),
        read: () => Promise.resolve(current),
        save: (_, _subject, _id, value) => save(value),
      },
      actor.subject,
      input.repositoryId,
      input.policy,
      now,
    ),
  )
  const url = 'https://example.org/api/repos/alice/demo/subscription'
  const params = { owner: 'alice', repo: 'demo' }
  const read = () => readSubscription({ request: new Request(url), params })
  const set = (subscribed: boolean, ignored = false) =>
    updateSubscription({
      request: new Request(url, { method: 'PUT', body: JSON.stringify({ subscribed, ignored }) }),
      params,
    })
  expect((await read()).status).toBe(404)
  const first = await set(true)
  expect(first.status).toBe(200)
  const body = await first.json()
  expect(body).toMatchObject({
    subscribed: true,
    ignored: false,
    reason: null,
    created_at: '1970-01-01T00:00:01.000Z',
    url,
    repository_url: 'https://example.org/api/repos/alice/demo',
  })
  now = 2000
  expect(await (await set(true)).json()).toEqual(body)
  expect(await (await read()).json()).toEqual(body)
  expect(save).toHaveBeenCalledTimes(1)
  readable = false
  expect((await read()).status).toBe(404)
  expect((await set(false)).status).toBe(404)
  expect(save).toHaveBeenCalledTimes(1)
  readable = true
  expect(await (await set(false)).json()).toMatchObject({
    subscribed: false,
    created_at: body.created_at,
  })
  expect((await set(false)).status).toBe(404)
  expect((await read()).status).toBe(404)
  expect(await (await set(true)).json()).toMatchObject({ created_at: '1970-01-01T00:00:02.000Z' })
  const before = save.mock.calls.length
  expect((await set(true, true)).status).toBe(400)
  expect(save).toHaveBeenCalledTimes(before)
  const muted = await (await set(false, true)).json()
  expect(muted).toMatchObject({ subscribed: false, ignored: true })
  now = 3000
  expect(await (await read()).json()).toEqual(muted)
  expect(await (await set(false, true)).json()).toEqual(muted)
  expect(save).toHaveBeenCalledTimes(before + 1)
  readable = false
  expect((await set(true)).status).toBe(404)
  readable = true
  expect(await (await read()).json()).toEqual(muted)
  const removed = await deleteSubscription({
    request: new Request(url, { method: 'DELETE' }),
    params,
  })
  expect(removed.status).toBe(204)
  expect(removed.body).toBeNull()
  expect((await read()).status).toBe(404)
})

it.each([true, false])(
  'checks repository ignore in all inbox consumers (ignored=%s)',
  async (ignored) => {
    const { receiveIssueAssignment } =
      await import('../../src/contexts/communication/application/notification-receive-issue-assignment.handler.ts')
    const { receiveIssueMention } =
      await import('../../src/contexts/communication/application/notification-receive-issue-mention.handler.ts')
    const { receiveCollaborationEvent } =
      await import('../../src/contexts/communication/application/notification-receive-collaboration.handler.ts')
    const scope = { [transactionScopeBrand]: true } as const
    const event = {
      repositoryId: 'repo',
      issueId: 'issue',
      recipientId: 'me',
      occurredAt: 20,
      version: 1,
    }
    const readWatch = vi.fn(() =>
      Promise.resolve(ignored ? { since: 10, policy: { mode: 'ignored' as const } } : undefined),
    )
    const saveThread = vi.fn()
    const readThread = vi.fn(() => Promise.resolve(undefined))
    const ports = {
      readWatch,
      readThread,
      saveThread,
      accountUserExists: () => Promise.resolve(true),
    }
    await receiveIssueAssignment(scope, event, {
      ...ports,
      findIssueAssignment: () => Promise.resolve(event),
      readVisibleIssueSource: () => Promise.resolve(event),
    })
    await receiveIssueMention(
      scope,
      { ...event, actorId: 'other', newMentionedUserIds: ['me'], contentRevision: 1 },
      {
        ...ports,
        readVisibleIssueSources: () =>
          Promise.resolve(
            new Map([
              [
                'issue',
                {
                  repositoryId: 'repo',
                  ownerId: 'org',
                  repositoryName: 'site',
                  number: 1,
                  title: 'Budget',
                  closeReason: null,
                },
              ],
            ]),
          ),
      },
    )
    const empty = () => Promise.resolve({ candidates: [] })
    await receiveCollaborationEvent(
      scope,
      {
        id: 'comment',
        type: 'issue.commented',
        resourceId: 'issue',
        resourceKind: 'issue',
        number: 1,
        actorId: 'other',
        participantIds: ['me'],
        mentionedUserIds: [],
        repositoryId: 'repo',
        occurredAt: 20,
        collaborationRevision: 1,
      },
      {
        exists: () => Promise.resolve(true),
        visible: () => Promise.resolve(true),
        readWatch,
        read: readThread,
        save: saveThread,
        participants: () => Promise.resolve({ recipients: [] }),
        subscribed: empty,
        watchers: empty,
      },
    )
    expect(readWatch).toHaveBeenCalledTimes(3)
    expect(readWatch).toHaveBeenCalledWith(scope, 'me', 'repo')
    expect(readThread).toHaveBeenCalledTimes(ignored ? 0 : 3)
    expect(saveThread).toHaveBeenCalledTimes(ignored ? 0 : 3)
  },
)
