import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { api, callOperation, login, repositoryOwnerName } from './e2e-actors.fixture'

test('personal projects and expenses are private and versioned', async ({ page, browser }) => {
  const other = await browser.newPage()
  try {
    const expectedSubject = await login(page, 'Local owner')
    await page.goto('about:blank')
    const peer = await login(other, 'Local developer')
    const title = 'private-' + randomUUID().slice(0, 10)
    const project = { title, requestId: randomUUID(), subject: expectedSubject }
    const createdProject = await callOperation(page, 'createProject', project)
    expect(createdProject).toMatchObject({ status: 'ok', project: { title } })
    expect(await callOperation(page, 'createProject', project)).toEqual(createdProject)
    const directory = await callOperation(page, 'listProjects', { expectedSubject })
    expect(directory).toMatchObject({
      status: 'ok',
      canCreate: true,
      canManage: true,
      canLinkRepository: true,
    })
    expect(directory.projects).toContainEqual(expect.objectContaining({ title }))
    const otherDirectory = await callOperation(other, 'listProjects', { expectedSubject: peer })
    expect(otherDirectory.status).toBe('ok')
    expect(JSON.stringify(otherDirectory)).not.toContain(title)
    expect(await callOperation(other, 'createProject', project)).toMatchObject({
      status: 'forbidden',
    })
    const path = '/api/finance/claims'
    const draft = {
      expectedSubject,
      id: randomUUID(),
      action: 'createDraft',
      amount: '120',
      currency: 'TWD',
      title,
    }
    const created = await api(page, path, draft)
    expect(created).toMatchObject({ code: 200, body: { draft: { title, version: 1 } } })
    const update = { ...draft, action: 'updateDraft', version: 1, amount: '150' }
    expect(await api(page, path, update)).toMatchObject({
      code: 200,
      body: { draft: { version: 2 } },
    })
    expect((await api(page, path, { ...update, amount: '170' })).code).toBe(409)
    expect((await api(other, path, { ...update, version: 2 })).code).toBe(403)
    expect(
      (await api(page, path, { expectedSubject, action: 'personal' })).body.drafts,
    ).toContainEqual(expect.objectContaining({ title, amount: '150', version: 2 }))
    expect(
      (await api(other, path, { expectedSubject: peer, action: 'personal' })).body.drafts,
    ).not.toContainEqual(expect.objectContaining({ title }))
  } finally {
    await other.close()
  }
})

test('only owners can change membership, teams and governance', async ({ page, browser }) => {
  const other = await browser.newPage()
  try {
    const ownerId = await login(page, 'Local owner')
    await page.goto('about:blank')
    const userId = await login(other, 'Local developer')
    const accountId = 'organization:' + randomUUID()
    const owner = 'owners'
    const team = 'teams'
    const name = 'Org' + randomUUID().slice(0, 8)
    const create = await callOperation(page, owner, { action: 'create', accountId, name })
    expect(create).toMatchObject({ status: 'ok', version: 1 })
    const add = { action: 'add-member', accountId, userId, expectedVersion: 1 }
    expect((await callOperation(other, 'membership', add)).status).toBe('forbidden')
    expect(await callOperation(page, 'membership', add)).toMatchObject({ status: 'ok', version: 2 })
    expect((await callOperation(page, 'membership', add)).status).toBe('conflict')
    const teamId = accountId + '/' + randomUUID()
    const command = { accountId, teamId, action: 'create', name: 'Crew', expectedVersion: 2 }
    expect(await callOperation(page, team, command)).toMatchObject({ status: 'ok', version: 3 })
    expect(
      (await callOperation(other, owner, { action: 'delete', accountId, expectedVersion: 3 }))
        .status,
    ).toBe('forbidden')
    const assignment = { accountId, teamId, userId }
    expect(
      await callOperation(page, 'teamRoster', {
        ...assignment,
        action: 'grant',
        expectedVersion: 3,
      }),
    ).toMatchObject({ status: 'ok', version: 4 })
    expect(
      await callOperation(page, 'teamRoster', {
        ...assignment,
        action: 'revoke',
        expectedVersion: 4,
      }),
    ).toMatchObject({ status: 'ok', version: 5 })
    expect(
      await callOperation(page, team, { accountId, teamId, action: 'delete', expectedVersion: 5 }),
    ).toMatchObject({ status: 'ok', version: 6 })
    expect(
      await callOperation(page, 'membership', {
        ...add,
        action: 'remove-member',
        expectedVersion: 6,
      }),
    ).toMatchObject({ status: 'ok', version: 7 })
    expect(await callOperation(page, owner, { action: 'inspect', accountId })).toMatchObject({
      status: 'ok',
      ownership: { version: 7, members: [ownerId], directOwners: [ownerId] },
    })
    const org = await repositoryOwnerName(ownerId, accountId)
    const username = await repositoryOwnerName(userId)
    const membershipPath = '/api/orgs/' + org + '/memberships/' + username
    const mutate = (path: string, method: 'PUT' | 'DELETE', version: number) =>
      page.request.fetch(path, {
        method,
        headers: { origin: 'http://127.0.0.1:15873', 'if-match': '"' + version + '"' },
        data: method === 'PUT' ? { role: 'member' } : {},
      })
    const added = await mutate(membershipPath, 'PUT', 7)
    expect(added.status()).toBe(200)
    expect(await added.json()).toMatchObject({ state: 'active', role: 'member', version: 8 })
    expect(await api(page, membershipPath)).toMatchObject({
      code: 200,
      body: {
        state: 'active',
        role: 'member',
        version: 8,
        organization: { login: org },
        user: { login: username },
      },
    })
    expect((await api(other, membershipPath)).code).toBe(403)
    expect((await mutate(membershipPath, 'PUT', 7)).status()).toBe(409)
    const id = randomUUID()
    expect(
      await callOperation(page, team, {
        ...command,
        teamId: accountId + '/' + id,
        name: 'Operators',
        expectedVersion: 8,
      }),
    ).toMatchObject({ status: 'ok', version: 9 })
    const { slugsForActor } =
      await import('../../src/bootstrap/operations/account/slugs/account-slugs.server.ts')
    const address = { collection: 'Team' as const, ownerId: accountId, id, subject: ownerId }
    const resource = await slugsForActor({ subject: ownerId }, { action: 'read', ...address })
    if (resource.status !== 'ok') throw Error('Missing team identity')
    if (!resource.slug)
      expect(
        (
          await slugsForActor(
            { subject: ownerId },
            {
              action: 'change',
              ...address,
              slug: 'operators',
              generation: resource.generation,
              expectedVersion: resource.version,
              requestId: randomUUID(),
            },
          )
        ).status,
      ).toBe('ok')
    const teamPath =
      '/api/orgs/' + org + '/teams/' + (resource.slug ?? 'operators') + '/memberships/' + username
    const assigned = await mutate(teamPath, 'PUT', 9)
    expect(assigned.status()).toBe(200)
    expect(await assigned.json()).toMatchObject({ state: 'active', role: 'member', version: 10 })
    expect(await api(page, teamPath)).toMatchObject({
      code: 200,
      body: { state: 'active', role: 'member', version: 10 },
    })
    expect((await mutate(teamPath, 'DELETE', 10)).status()).toBe(204)
    expect((await api(page, teamPath)).code).toBe(404)
    expect((await mutate(membershipPath, 'DELETE', 11)).status()).toBe(204)
    expect((await api(page, membershipPath)).code).toBe(404)
    expect(await callOperation(page, owner, { action: 'inspect', accountId })).toMatchObject({
      status: 'ok',
      ownership: { version: 12, members: [ownerId] },
    })
    const namedTeam = teamPath.slice(0, teamPath.indexOf('/memberships/'))
    expect((await mutate(namedTeam, 'DELETE', 11)).status()).toBe(409)
    const patchName = (path: string, version: number, newName: string) =>
      page.request.fetch(path, {
        method: 'PATCH',
        headers: { origin: 'http://127.0.0.1:15873', 'if-match': '"' + version + '"' },
        data: { name: newName },
      })
    expect(await api(page, namedTeam)).toMatchObject({
      code: 200,
      body: {
        name: 'Operators',
        organization: {
          id: accountId,
          login: org,
          created_at: expect.any(String),
          updated_at: expect.any(String),
          archived_at: null,
          followers: 0,
          following: 0,
          public_gists: 0,
          has_organization_projects: true,
          has_repository_projects: true,
        },
        members_count: expect.any(Number),
        repos_count: 0,
        created_at: expect.any(String),
        updated_at: expect.any(String),
      },
    })
    expect((await patchName(namedTeam, 12, 'Operations')).status()).toBe(200)
    expect(await api(page, namedTeam)).toMatchObject({ code: 200, body: { name: 'Operations' } })
    const changeDefault = await page.request.fetch(namedTeam, {
      method: 'PATCH',
      headers: { origin: 'http://127.0.0.1:15873', 'if-match': '"13"' },
      data: { permission: 'push' },
    })
    expect(changeDefault.status()).toBe(200)
    expect(await api(page, namedTeam)).toMatchObject({ code: 200, body: { permission: 'push' } })
    expect((await mutate(namedTeam, 'DELETE', 14)).status()).toBe(204)
    const empty = 'organization:' + randomUUID()
    expect(
      await callOperation(page, owner, { action: 'create', accountId: empty, name: 'Empty' }),
    ).toMatchObject({ status: 'ok' })
    const label = await repositoryOwnerName(ownerId, empty)
    const orgPath = '/api/orgs/' + label
    expect(await api(page, orgPath)).toMatchObject({
      code: 200,
      body: { name: 'Empty', version: 1 },
    })
    expect((await patchName(orgPath, 1, 'Retiring')).status()).toBe(200)
    expect(await api(page, orgPath)).toMatchObject({
      code: 200,
      body: { name: 'Retiring', version: 2 },
    })
    const base = () =>
      page.request.fetch(orgPath, {
        method: 'PATCH',
        headers: { origin: 'http://127.0.0.1:15873', 'if-match': '"2"' },
        data: { default_repository_permission: 'none' },
      })
    const changedBase = await base()
    expect(changedBase.status()).toBe(200)
    expect(await changedBase.json()).toMatchObject({
      version: 3,
      default_repository_permission: 'none',
    })
    expect((await base()).status()).toBe(409)
    expect((await mutate(orgPath, 'DELETE', 3)).status()).toBe(202)
    const enterprise = 'enterprise:' + randomUUID()
    const establish = {
      action: 'create',
      accountId: enterprise,
      name: 'Enterprise',
      organizationId: accountId,
    }
    expect((await callOperation(other, owner, establish)).status).toBe('forbidden')
    expect((await callOperation(page, owner, establish)).status).toBe('ok')
    expect(
      await callOperation(page, owner, { action: 'inspect', accountId: enterprise }),
    ).toMatchObject({
      status: 'ok',
      ownership: { directOwners: [ownerId] },
    })
  } finally {
    await other.close()
  }
})

test('versioned content rejects stale writes and isolates private revisions', async ({
  page,
  browser,
}) => {
  const other = await browser.newPage()
  try {
    const ownerId = await login(page, 'Local owner')
    await page.goto('about:blank')
    const peer = await login(other, 'Local developer')
    await repositoryOwnerName(ownerId)
    const repo = await api(page, '/api/user/repos', {
      name: 'docs-' + randomUUID().slice(0, 8),
      requestId: randomUUID(),
    })
    expect(repo.code).toBe(201)
    const path =
      '/api/repos/' + (await repositoryOwnerName(ownerId)) + '/' + repo.body.repository.name
    const control = path + '/version-control'
    const subject = ownerId
    const topics = {
      subject,
      requestId: randomUUID(),
      names: ['Site', 'site', 'Build'],
      expectedVersion: 0,
    }
    expect(await api(page, path + '/topics', topics, 'PUT')).toMatchObject({
      code: 200,
      body: { names: ['build', 'site'] },
    })
    expect((await api(page, path + '/topics', topics, 'PUT')).code).toBe(200)
    expect(
      (await api(page, path + '/topics', { ...topics, requestId: randomUUID() }, 'PUT')).code,
    ).toBe(409)
    const properties = path + '/properties/values'
    const patch = await page.request.patch(properties, {
      headers: { origin: 'http://127.0.0.1:15873' },
      data: {
        subject,
        requestId: randomUUID(),
        expectedVersion: 1,
        properties: [{ property_name: 'site', value: 'west' }],
      },
    })
    expect(patch.status()).toBe(204)
    expect((await api(page, properties)).body).toEqual([{ property_name: 'site', value: 'west' }])
    const initialize = { action: 'initialize', subject, requestId: randomUUID() }
    expect(await api(page, control, initialize)).toMatchObject({
      code: 200,
      body: { status: 'ok' },
    })
    const branches = await api(page, path + '/branches')
    expect(branches).toMatchObject({ code: 200, body: [{ name: 'main' }] })
    const push = {
      action: 'push',
      subject,
      requestId: randomUUID(),
      branch: 'main',
      expectedHeadCommitId: branches.body[0].commit.sha,
      message: 'first revision',
      resourceId: 'manual',
      format: 'text',
      content: 'private revision',
    }
    const result = await api(page, control, push)
    expect(result).toMatchObject({ code: 200, body: { commitId: expect.any(String) } })
    expect(await api(page, control, push)).toEqual(result)
    const read = path + '/contents/manual'
    expect(await api(page, read)).toMatchObject({
      code: 200,
      body: { entry: { content: push.content } },
    })
    expect([403, 404]).toContain((await api(other, read)).code)
    const edit = { ...push, requestId: randomUUID(), content: 'second revision' }
    expect((await api(page, control, edit)).code).toBe(409)
    const current = { ...edit, requestId: randomUUID(), expectedHeadCommitId: result.body.commitId }
    expect([403, 404]).toContain((await api(other, control, { ...current, subject: peer })).code)
    expect((await api(page, control, current)).code).toBe(200)
    expect((await api(page, read)).body.entry.content).toBe(edit.content)
    expect((await api(page, read + '?ref=' + result.body.commitId)).body.entry.content).toBe(
      push.content,
    )
  } finally {
    await other.close()
  }
})

test('a member submits evidence and only an independent manager can approve', async ({
  page,
  browser,
}) => {
  const member = await browser.newPage()
  try {
    const manager = await login(page, 'Local owner')
    await page.goto('about:blank')
    const expectedSubject = await login(member, 'Local developer')
    const payerId = 'organization:' + randomUUID()
    expect(
      (
        await callOperation(page, 'owners', {
          action: 'create',
          accountId: payerId,
          name: 'Payer',
        })
      ).status,
    ).toBe('ok')
    expect(
      (
        await callOperation(page, 'membership', {
          action: 'add-member',
          accountId: payerId,
          userId: expectedSubject,
          expectedVersion: 1,
        })
      ).status,
    ).toBe('ok')
    const path = '/api/finance/claims'
    const id = randomUUID()
    const source = { id, expectedSubject }
    const submit = { ...source, action: 'submitPersonal', version: 2, payerId }
    expect(
      (
        await api(member, path, {
          ...source,
          action: 'createDraft',
          title: 'Travel',
          amount: '40',
          currency: 'TWD',
        })
      ).code,
    ).toBe(200)
    expect(await api(member, path, { ...submit, version: 1 })).toMatchObject({
      body: { status: 'invalid' },
    })
    const receipt = {
      mediaType: 'image/png',
      name: 'receipt.png',
      data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    }
    expect(
      await api(member, path, { ...source, action: 'attachReceipt', receipt, version: 1 }),
    ).toMatchObject({ code: 200, body: { draft: { version: 2 } } })
    const sent = await api(member, path, submit)
    expect(sent).toMatchObject({
      code: 200,
      body: { record: { id, version: 1, state: 'pending' } },
    })
    expect(await api(member, path, submit)).toEqual(sent)
    const review = {
      action: 'approvePersonal',
      id,
      version: 1,
      submitter: expectedSubject,
      expectedSubject: manager,
    }
    expect((await api(member, path, { ...review, expectedSubject })).code).toBe(403)
    expect(await api(page, path, review)).toMatchObject({
      code: 200,
      body: { record: { id, version: 2, state: 'approved', reviewer: manager } },
    })
    expect((await api(page, path, { ...review, action: 'rejectPersonal' })).code).toBe(409)
    const result = await api(member, path, { expectedSubject, action: 'personal' })
    expect(result.body.drafts).not.toContainEqual(expect.objectContaining({ id }))
    expect(result.body.claims.filter((claim: { id: string }) => claim.id === id)).toMatchObject([
      { id, version: 2, state: 'approved', reviewer: manager },
    ])
  } finally {
    await member.close()
  }
})

test('my directory recomputes enterprise qualification across organizations without expanding account access', async ({
  page,
  browser,
}) => {
  const peer = await browser.newPage()
  try {
    await login(page, 'Local owner')
    const userId = await login(peer, 'Local developer')
    const a = 'organization:' + randomUUID(),
      b = 'organization:' + randomUUID(),
      enterpriseId = 'enterprise:' + randomUUID()
    const create = async (accountId: string, organizationId?: string) => {
      expect(
        await callOperation(page, 'owners', {
          action: 'create',
          accountId,
          organizationId,
          name: 'Membership' + randomUUID().slice(0, 8),
        }),
      ).toMatchObject({ status: 'ok' })
    }
    const change = async (
      accountId: string,
      expectedVersion: number,
      action: 'add-member' | 'remove-member',
    ) => {
      expect(
        await callOperation(page, 'membership', {
          accountId,
          userId,
          action,
          expectedVersion,
        }),
      ).toMatchObject({ status: 'ok' })
    }
    const directory = (accountId?: string) =>
      callOperation(peer, 'directory', accountId ? { accountId } : {})
    expect(await callOperation(peer, 'self', {})).toMatchObject({
      status: 'ok',
      account: { id: userId, createdAt: expect.any(String) },
    })
    expect(await callOperation(page, 'self', { accountId: userId })).toEqual({
      status: 'forbidden',
    })
    const check = async (hasOrganizationMembership: boolean) => {
      expect((await directory()).accounts).toContainEqual(
        expect.objectContaining({ id: enterpriseId, hasOrganizationMembership }),
      )
    }
    await create(a)
    await create(b)
    await create(enterpriseId, a)
    expect(
      await callOperation(page, 'teams', {
        action: 'affiliate',
        accountId: b,
        enterpriseId,
        expectedVersion: 1,
      }),
    ).toMatchObject({ status: 'ok' })
    await change(a, 2, 'add-member')
    expect(JSON.stringify(await directory())).not.toContain(enterpriseId)
    expect((await directory(enterpriseId)).status).toBe('forbidden')
    await change(enterpriseId, 1, 'add-member')
    await check(true)
    expect((await directory(b)).status).toBe('forbidden')
    await change(b, 2, 'add-member')
    await change(a, 3, 'remove-member')
    await check(true)
    await change(b, 3, 'remove-member')
    await check(false)
  } finally {
    await peer.close()
  }
})

test('a member-created child stays independent until a different session approves it', async ({
  page,
  browser,
}) => {
  const other = await browser.newPage()
  try {
    const ownerSubject = await login(page, 'Local owner')
    await page.goto('about:blank')
    const userId = await login(other, 'Local developer')
    const accountId = 'organization:' + randomUUID()
    const endpoint = 'teams'
    const parentTeamId = accountId + '/' + randomUUID()
    const teamId = accountId + '/' + randomUUID()
    expect(
      (
        await callOperation(page, 'owners', {
          accountId,
          action: 'create',
          name: 'Review' + randomUUID().slice(0, 8),
        })
      ).status,
    ).toBe('ok')
    expect(
      (
        await callOperation(page, 'membership', {
          accountId,
          action: 'add-member',
          expectedVersion: 1,
          userId,
        })
      ).status,
    ).toBe('ok')
    const create = { accountId, action: 'create', visible: true }
    expect(
      (
        await callOperation(page, endpoint, {
          ...create,
          teamId: parentTeamId,
          name: 'Platform',
          expectedVersion: 2,
        })
      ).status,
    ).toBe('ok')
    expect(
      (
        await callOperation(other, endpoint, {
          ...create,
          teamId,
          name: 'Frontend',
          expectedVersion: 3,
        })
      ).status,
    ).toBe('ok')
    const repository = await api(
      page,
      '/api/orgs/' + (await repositoryOwnerName(ownerSubject, accountId)) + '/repos',
      {
        name: 'governance',
        requestId: randomUUID(),
      },
    )
    const orgLogin = await repositoryOwnerName(ownerSubject, accountId)
    const accountUrl = 'http://127.0.0.1:15873/api/users/' + orgLogin
    const named = {
      full_name: orgLogin + '/governance',
      owner: {
        login: orgLogin,
        id: accountId,
        type: 'Organization',
        followers_url: accountUrl + '/followers',
        following_url: accountUrl + '/following{/other_user}',
        gists_url: accountUrl + '/gists{/gist_id}',
        starred_url: accountUrl + '/starred{/owner}{/repo}',
        subscriptions_url: accountUrl + '/subscriptions',
        organizations_url: accountUrl + '/orgs',
        received_events_url: accountUrl + '/received_events',
        repos_url: 'http://127.0.0.1:15873/api/orgs/' + orgLogin + '/repos',
        gravatar_id: null,
        site_admin: false,
      },
    }
    expect(repository.code).toBe(201)
    expect(repository.body).toMatchObject(named)
    expect((await api(page, '/api/orgs/' + orgLogin + '/repos?type=member')).body).toContainEqual(
      expect.objectContaining({ ...named, owner: expect.objectContaining(named.owner) }),
    )
    const repositoryId = repository.body.repository.id
    const access = 'access'
    const directory = async () =>
      (
        await callOperation(page, access, {
          ownerId: accountId,
          repositoryId,
          action: 'inspect-direct',
        })
      ).effectiveAccess
    expect(
      (
        await callOperation(page, access, {
          action: 'grant',
          organizationId: accountId,
          repositoryId,
          teamId: parentTeamId,
          role: 'write',
          expectedVersion: 4,
          accessVersion: 0,
        })
      ).status,
    ).toBe('ok')
    const parent = await api(page, '/api/orgs/' + orgLogin + '/teams/platform')
    expect(parent).toMatchObject({ code: 200, body: { repos_count: 1 } })
    const move = { accountId, teamId, parentTeamId, action: 'set-parent', expectedVersion: 4 }
    expect((await callOperation(other, endpoint, move)).status).toBe('forbidden')
    expect((await callOperation(other, endpoint, { ...move, review: 'request' })).status).toBe('ok')
    const list = () => callOperation(page, 'directory', { accountId })
    const snapshot = await list()
    expect(snapshot.teams).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: parentTeamId,
          reviews: [expect.objectContaining({ child: teamId, cancel: false })],
        }),
      ]),
    )
    expect(await directory()).toContainEqual(expect.objectContaining({ uid: userId, role: 'read' }))
    const approve = { ...move, review: 'approve', expectedVersion: 5 }
    expect((await callOperation(other, endpoint, approve)).status).toBe('forbidden')
    expect((await callOperation(page, endpoint, approve)).status).toBe('ok')
    expect((await list()).teams).toContainEqual(
      expect.objectContaining({ id: teamId, parentTeamId }),
    )
    expect(await directory()).toContainEqual(
      expect.objectContaining({
        uid: userId,
        role: 'write',
        sources: expect.arrayContaining([{ source: 'team', teamId: parentTeamId, role: 'write' }]),
      }),
    )
    const policy = {
      action: 'creation-policy',
      accountId,
      membersCanCreateTeams: false,
      expectedVersion: 6,
    }
    expect((await callOperation(other, endpoint, policy)).status).toBe('forbidden')
    expect((await callOperation(page, endpoint, policy)).status).toBe('ok')
    expect(
      (
        await callOperation(other, endpoint, {
          ...create,
          teamId: accountId + '/' + randomUUID(),
          name: 'Denied',
          expectedVersion: 7,
        })
      ).status,
    ).toBe('forbidden')
  } finally {
    await other.close()
  }
})
