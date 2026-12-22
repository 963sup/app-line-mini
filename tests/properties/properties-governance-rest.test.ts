import { expect, it, vi } from 'vitest'
import { changeDirectGrant } from '../../src/contexts/collaboration/domain/repository-grants.policy.ts'

it('removes direct read and role together at one observed version and preserves independent sources', () => {
  const current = {
    ownerId: 'owner',
    accessVersion: 2,
    archived: true,
    directReaders: ['alice', 'bob'],
    directRoles: [
      { uid: 'alice', role: 'write' },
      { uid: 'carol', role: 'read' },
    ],
    teamReads: [{ id: 't' }],
  }
  const revoke = { action: 'remove-collaborator', version: 2, uid: 'alice' } as const
  expect(changeDirectGrant(current, revoke, true)).toEqual({
    status: 'ok',
    update: {
      accessVersion: 3,
      directReaders: ['bob'],
      directRoles: [{ uid: 'carol', role: 'read' }],
    },
  })
  expect(changeDirectGrant(current, { ...revoke, version: 1 }, true)).toEqual({
    status: 'conflict',
  })
  expect(changeDirectGrant(current, { ...revoke, uid: 'owner' }, true)).toEqual({
    status: 'invalid',
  })
  expect(changeDirectGrant(current, { ...revoke, uid: 'absent' }, true)).toEqual({ status: 'ok' })
})
const { write, resolve, slug } = vi.hoisted(() => ({
  write: vi.fn(),
  resolve: vi.fn(),
  slug: vi.fn(),
}))
vi.mock('../../src/bootstrap/bootstrap-public.server.ts', () => ({
  withPrincipal: (
    _: Request,
    input: unknown,
    run: (actor: { subject: string }, input: unknown) => unknown,
  ) => run({ subject: 'actor' }, input),
}))
vi.mock('../../src/bootstrap/operations/account/account-public.server.ts', () => ({
  manageOwnersForActor: write,
  organizationPublication: () =>
    Promise.resolve({
      default_repository_permission: 'read',
      public_repos: 3,
      public_gists: 4,
      followers: 5,
      following: 6,
      created_at: '2025-01-01T00:00:00.000Z',
      updated_at: '2025-01-02T00:00:00.000Z',
      archived_at: null,
      has_organization_projects: true,
      has_repository_projects: true,
    }),
  teamRepositoryCount: () => Promise.resolve(2),
  listMyAccountsForActor: write,
  manageTeamsForActor: write,
  resolveUsernameForActor: resolve,
  slugsForActor: slug,
}))
vi.mock('../../src/bootstrap/operations/repository/repository-public.server.ts', () => ({
  manageAccessForActor: write,
}))
it('rejects injected identities, stale names and unversioned removal before dispatch', async () => {
  const { deleteOrganization, deleteTeam } =
    await import('../../src/contexts/governance/adapters/inbound/http/iam/ownership/named-removal.http.server.ts')
  const { removeCollaborator } =
    await import('../../src/contexts/collaboration/adapters/inbound/http/repository/access/remove-collaborator.http.server.ts')
  const org = 'organization:11111111-1111-4111-8111-111111111111'
  const id = '22222222-2222-4222-8222-222222222222'
  const request = (body = {}, etag = '"7"') =>
    new Request('https://example.org/api/', {
      method: 'DELETE',
      headers: { 'if-match': etag },
      body: JSON.stringify(body),
    })
  for (const [invoke, command, status] of [
    [
      (r: Request) => deleteOrganization({ request: r, params: { org: 'acme' } }),
      { action: 'delete', accountId: org, expectedVersion: 7 },
      202,
    ],
    [
      (r: Request) => deleteTeam({ request: r, params: { org: 'acme', team_slug: 'ops' } }),
      { action: 'delete', accountId: org, expectedVersion: 7, teamId: org + '/' + id },
      204,
    ],
    [
      (r: Request) =>
        removeCollaborator({
          request: r,
          params: { owner: 'acme', repo: 'ops', username: 'alice' },
        }),
      { action: 'remove-collaborator', ownerId: org, repositoryId: id, uid: 'uid', version: 7 },
      204,
    ],
  ] as const) {
    write.mockReset().mockResolvedValue({ status: 'ok', version: 8 })
    slug.mockResolvedValue({ status: 'ok', username: 'acme', slug: 'ops', ownerId: org, id })
    resolve.mockResolvedValue({ status: 'historical' })
    expect((await invoke(request())).status).toBe(404)
    resolve.mockImplementation((_, { username }) => ({
      status: 'current',
      target:
        username === 'alice' ? { kind: 'User', id: 'uid' } : { kind: 'Organization', id: org },
    }))
    expect((await invoke(request({ accountId: 'other' }))).status).toBe(400)
    for (const tag of ['', '*', 'W/"7"', '"1.5"', '"9007199254740992"'])
      expect((await invoke(request({}, tag))).status).toBe(400)
    expect(write).not.toHaveBeenCalled()
    const response = await invoke(request())
    expect(response.status).toBe(status)
    if (status === 204) expect(await response.text()).toBe('')
    expect(write).toHaveBeenCalledWith({ subject: 'actor' }, command)
    write.mockResolvedValue({ status: 'conflict' })
    expect((await invoke(request())).status).toBe(409)
  }
})
it('checks actual collaborators and binds a single versioned role grant to the named user', async () => {
  const { checkCollaborator, addCollaborator } =
    await import('../../src/contexts/collaboration/adapters/inbound/http/repository/access/remove-collaborator.http.server.ts')
  const params = { owner: 'acme', repo: 'ops', username: 'alice' }
  const request = new Request('https://example.org')
  resolve.mockImplementation((_, { username }) => ({
    status: 'current',
    target: { kind: 'User', id: username + '-uid' },
  }))
  slug.mockResolvedValue({ status: 'ok', username: 'acme', slug: 'ops', ownerId: 'org', id: 'r' })
  write.mockReset().mockResolvedValue({ status: 'ok', collaborators: ['alice-uid'] })
  expect((await checkCollaborator({ params, request })).status).toBe(204)
  expect(
    (await checkCollaborator({ params: { ...params, username: 'bob' }, request })).status,
  ).toBe(404)
  write.mockResolvedValue({ status: 'ok' })
  const put = (body: object) =>
    addCollaborator({
      params,
      request: new Request(request.url, {
        method: 'PUT',
        headers: { 'if-match': '"0"' },
        body: JSON.stringify(body),
      }),
    })
  expect((await put({ permission: 'push', uid: 'other' })).status).toBe(400)
  expect((await put({ permission: 'push' })).status).toBe(204)
  expect(write).toHaveBeenLastCalledWith(
    { subject: 'actor' },
    {
      ownerId: 'org',
      repositoryId: 'r',
      action: 'set-role',
      role: 'write',
      uid: 'alice-uid',
      version: 0,
    },
  )
})
it('reads authorized organization and team names and requires versioned patches with no injected selector', async () => {
  const { readOrganization, updateOrganization, readTeam, updateTeam } =
    await import('../../src/contexts/governance/adapters/inbound/http/iam/ownership/named-settings.http.server.ts')
  const accountId = 'organization:11111111-1111-4111-8111-111111111111'
  const id = '11111111-1111-4111-8111-111111111112'
  const teamId = accountId + '/' + id
  const params = { org: 'acme', team_slug: 'ops' }
  resolve.mockResolvedValue({ status: 'current', target: { kind: 'Organization', id: accountId } })
  slug.mockResolvedValue({ status: 'ok', ownerId: accountId, username: 'acme', slug: 'ops', id })
  write.mockReset().mockImplementation((_, input) =>
    input.action === 'inspect'
      ? { status: 'ok', ownership: { version: 7, name: 'Acme' } }
      : input.action === 'rename'
        ? { status: 'conflict' }
        : {
            status: 'ok',
            teams: [
              {
                id: teamId,
                membersCount: 2,
                createdAt: 1000,
                updatedAt: 2000,
                incarnation: 'generation',
                ownerAccountId: accountId,
                name: 'Ops',
              },
            ],
          },
  )
  const request = new Request('https://example.org/api/orgs/acme')
  expect(await (await readOrganization({ request, params: { org: 'acme' } })).json()).toMatchObject(
    {
      id: accountId,
      name: 'Acme',
      default_repository_permission: 'read',
      public_repos: 3,
      public_gists: 4,
      followers: 5,
      following: 6,
      created_at: '2025-01-01T00:00:00.000Z',
      updated_at: '2025-01-02T00:00:00.000Z',
      archived_at: null,
      has_organization_projects: true,
      has_repository_projects: true,
      login: 'acme',
      hooks_url: 'https://example.org/api/orgs/acme/hooks',
    },
  )
  expect(await (await readTeam({ request, params })).json()).toMatchObject({
    id: teamId,
    name: 'Ops',
    slug: 'ops',
    created_at: '1970-01-01T00:00:01.000Z',
    updated_at: '1970-01-01T00:00:02.000Z',
    repos_count: 2,
    organization: { id: accountId, public_repos: 3, public_gists: 4, followers: 5, following: 6 },
    type: 'organization',
    notification_setting: 'notifications_enabled',
    repositories_url: 'https://example.org/api/orgs/acme/teams/ops/repos',
  })
  for (const handler of [updateOrganization, updateTeam]) {
    const patch = (body: object) => {
      const patchRequest = new Request('https://example.org', {
        method: 'PATCH',
        headers: { 'if-match': '"7"' },
        body: JSON.stringify(body),
      })
      return handler === updateTeam
        ? updateTeam({ params, request: patchRequest })
        : updateOrganization({ params: { org: 'acme' }, request: patchRequest })
    }
    expect((await patch({ name: 'Z', accountId: 'other' })).status).toBe(400)
    expect((await patch({ name: 'Z' })).status).toBe(409)
    if (handler === updateTeam) {
      expect(
        (
          await patch({
            name: 'Z',
            description: 'work',
            notification_setting: 'notifications_disabled',
          })
        ).status,
      ).toBe(409)
      expect(write).toHaveBeenLastCalledWith(
        { subject: 'actor' },
        {
          accountId,
          teamId,
          action: 'rename',
          expectedVersion: 7,
          name: 'Z',
          description: 'work',
          notifications: false,
        },
      )
    }
  }
})

it('resolves a local parent by slug or stable ID and keeps team privacy separate from hierarchy', async () => {
  const { updateTeam } =
    await import('../../src/contexts/governance/adapters/inbound/http/iam/ownership/named-settings.http.server.ts')
  const accountId = 'organization:11111111-1111-4111-8111-111111111111'
  const id = '11111111-1111-4111-8111-111111111112'
  const parent = '11111111-1111-4111-8111-111111111113'
  const teamId = accountId + '/' + id
  const parentTeamId = accountId + '/' + parent
  resolve.mockResolvedValue({ status: 'current', target: { kind: 'Organization', id: accountId } })
  slug.mockImplementation((_, arg) => ({
    status: 'ok',
    username: 'acme',
    slug: arg.slug,
    id: arg.slug === 'ops' ? id : parent,
    ownerId: arg.slug === 'foreign' ? 'other' : accountId,
  }))
  write.mockReset().mockResolvedValue({ status: 'conflict' })
  const patch = (body: object) =>
    updateTeam({
      params: { org: 'acme', team_slug: 'ops' },
      request: new Request('https://example.org', {
        method: 'PATCH',
        headers: { 'if-match': '"7"' },
        body: JSON.stringify(body),
      }),
    })
  for (const body of [
    { parent_team_id: parentTeamId, parent_team_slug: 'parent' },
    { privacy: 'secret', name: 'other' },
    { parent_team_id: 1 },
    { privacy: 'visible' },
    { org: 'other', privacy: 'closed' },
  ])
    expect((await patch(body)).status).toBe(400)
  expect((await patch({ parent_team_slug: 'foreign' })).status).toBe(404)
  expect(write).not.toHaveBeenCalled()
  for (const [body, command] of [
    [{ privacy: 'secret' }, { action: 'visibility', visible: false }],
    [{ privacy: 'closed' }, { action: 'visibility', visible: true }],
    [{ parent_team_slug: 'parent' }, { action: 'set-parent', parentTeamId }],
    [{ parent_team_id: parentTeamId }, { action: 'set-parent', parentTeamId }],
    [{ parent_team_id: null }, { action: 'set-parent', parentTeamId: null }],
  ] as const) {
    expect((await patch(body)).status).toBe(409)
    expect(write).toHaveBeenLastCalledWith(
      { subject: 'actor' },
      { accountId, teamId, expectedVersion: 7, ...command },
    )
  }
})

it('counts only active local team members and keeps the roster private', async () => {
  const { visibleTeams } =
    await import('../../src/contexts/governance/application/organization-visible-teams.query.ts')
  const account = {
    id: 'org',
    kind: 'Organization' as const,
    version: 1,
    directOwners: ['u'],
    members: ['u', 'v'],
    teams: [
      {
        id: 'org/t',
        incarnation: 'one',
        ownerAccountId: 'org',
        name: 'team',
        members: ['u', 'v', 'removed', 'v'],
      },
    ],
  }
  const rows = await visibleTeams('u', 'org', () => Promise.resolve(account))
  expect(rows[0]).toMatchObject({ membersCount: 2 })
  expect(rows[0]).not.toHaveProperty('members')
})
