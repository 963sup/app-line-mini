import {
  changeTeamMembership,
  ownershipServices,
} from '../../src/contexts/governance/contracts/organization-application.api.ts'
import type {
  EligibilityCommand,
  MembershipCommand,
} from '../../src/contexts/governance/contracts/organization-application.api.ts'
import { beforeEach, expect, it, vi } from 'vitest'
import {
  addMember,
  grantMember,
  readMember,
  readTeamMember,
  removeMember,
  revokeMember,
} from '../../src/contexts/governance/adapters/inbound/http/iam/membership/named-membership.http.server.ts'

const { resolveName, slug, write, teamWrite, roster, inspect } = vi.hoisted(() => ({
  resolveName: vi.fn(),
  slug: vi.fn(),
  write: vi.fn(),
  teamWrite: vi.fn(),
  roster: vi.fn(),
  inspect: vi.fn(),
}))
vi.mock('../../src/bootstrap/bootstrap-public.server.ts', () => ({
  withPrincipal: (
    _: Request,
    input: unknown,
    invoke: (actor: { subject: string }, data: unknown) => unknown,
  ) => invoke({ subject: 'owner' }, input),
}))
vi.mock('../../src/bootstrap/operations/account/account-public.server.ts', () => ({
  resolveUsernameForActor: resolveName,
  slugsForActor: slug,
  manageOwnersForActor: inspect,
}))
vi.mock('../../src/bootstrap/operations/iam/iam-public.server.ts', () => ({
  changeOwnerEligibilityForActor: write,
  changeTeamMembershipForActor: teamWrite,
  readMembersForActor: roster,
}))
const accountId = 'organization:11111111-1111-1111-1111-111111111111'
const id = '22222222-2222-2222-2222-222222222222'
const params = { org: 'studio', username: 'alice' }
const team = { ...params, team_slug: 'crew' }
const request = (method: string, body: object = {}) =>
  new Request('https://example.org/api/orgs/studio/memberships/alice', {
    method,
    headers: { 'if-match': '"7"' },
    body: JSON.stringify(body),
  })
beforeEach(() => {
  vi.resetAllMocks()
  resolveName.mockImplementation((_, { username }) => ({
    status: 'current',
    username,
    target:
      username === 'studio' ? { kind: 'Organization', id: accountId } : { kind: 'User', id: 'uid' },
  }))
  slug.mockResolvedValue({ status: 'ok', slug: 'crew', ownerId: accountId, id, username: 'studio' })
  inspect.mockResolvedValue({
    status: 'ok',
    ownership: { version: 7, directOwners: ['owner'], members: ['owner'] },
  })
  roster.mockResolvedValue({ status: 'ok', version: 7, members: ['uid'], maintainers: [] })
  write.mockResolvedValue({ status: 'ok', version: 8 })
  teamWrite.mockResolvedValue({ status: 'ok', version: 8 })
})
it('binds organization membership to current names and the authenticated actor, never a body identifier', async () => {
  expect((await addMember({ params, request: request('PUT', { userId: 'other' }) })).status).toBe(
    400,
  )
  expect((await addMember({ params, request: request('PUT', { role: 'admin' }) })).status).toBe(400)
  expect(write).not.toHaveBeenCalled()
  const result = await addMember({ params, request: request('PUT', { role: 'member' }) })
  expect(result.status).toBe(200)
  expect(await result.json()).toMatchObject({ state: 'active', role: 'member' })
  expect(write).toHaveBeenCalledWith(
    { subject: 'owner' },
    { accountId, userId: 'uid', action: 'add-member', expectedVersion: 7 },
  )
  const deleted = await removeMember({ params, request: request('DELETE') })
  expect(deleted.status).toBe(204)
  expect(await deleted.text()).toBe('')
  expect(write).toHaveBeenLastCalledWith(
    { subject: 'owner' },
    { accountId, userId: 'uid', action: 'remove-member', expectedVersion: 7 },
  )
})
it('refuses stale names, cross-organization slugs and stale writes', async () => {
  resolveName.mockResolvedValueOnce({
    status: 'redirect',
    target: { kind: 'Organization', id: accountId },
  })
  expect((await removeMember({ params, request: request('DELETE') })).status).toBe(404)
  expect(write).not.toHaveBeenCalled()
  slug.mockResolvedValueOnce({
    status: 'ok',
    slug: 'crew',
    ownerId: 'other',
    id,
    username: 'studio',
  })
  expect((await revokeMember({ params: team, request: request('DELETE') })).status).toBe(404)
  expect(teamWrite).not.toHaveBeenCalled()
  teamWrite.mockResolvedValueOnce({ status: 'conflict' })
  expect((await revokeMember({ params: team, request: request('DELETE') })).status).toBe(409)
})
it('binds the exact team, role and source version on grant and revoke', async () => {
  const result = await grantMember({
    params: team,
    request: request('PUT', { role: 'maintainer' }),
  })
  expect(await result.json()).toMatchObject({ state: 'active', role: 'maintainer' })
  expect(teamWrite).toHaveBeenCalledWith(
    { subject: 'owner' },
    {
      accountId,
      userId: 'uid',
      teamId: accountId + '/' + id,
      expectedVersion: 7,
      action: 'grant',
      role: 'maintainer',
    },
  )
  expect((await revokeMember({ params: team, request: request('DELETE') })).status).toBe(204)
  expect(teamWrite).toHaveBeenLastCalledWith(
    { subject: 'owner' },
    {
      accountId,
      userId: 'uid',
      teamId: accountId + '/' + id,
      expectedVersion: 7,
      action: 'revoke',
    },
  )
})
it('rechecks owner and team authority at the source and rejects stale named deletions', async () => {
  let current = {
    id: accountId,
    kind: 'Organization' as const,
    members: ['owner', 'uid'],
    directOwners: ['owner'],
    version: 7,
  }
  const unexpected = (): never => {
    throw Error('unexpected port')
  }
  const source = ownershipServices(
    {
      read: () => Promise.resolve(current),
      replace: (key, version, facts) => {
        if (key !== accountId || version !== current.version) return Promise.resolve(false)
        current = { ...current, ...facts, version: version + 1 }
        return Promise.resolve(true)
      },
      save: unexpected,
      remove: unexpected,
      create: unexpected,
      createEnterprise: unexpected,
      matchesCreation: unexpected,
    },
    undefined,
    () => Promise.resolve(true),
  )
  write.mockImplementation(({ subject }: { subject: string }, input: EligibilityCommand) =>
    source.change(subject, input),
  )
  const teamId = accountId + '/' + id
  const save = vi.fn(() => Promise.resolve(true))
  teamWrite.mockImplementation(({ subject }: { subject: string }, input: MembershipCommand) =>
    changeTeamMembership(subject, input, {
      read: () =>
        Promise.resolve({
          ...current,
          teams: [
            {
              id: teamId,
              ownerAccountId: accountId,
              incarnation: id,
              name: 'Crew',
              members: ['uid'],
            },
          ],
        }),
      save,
    }),
  )
  expect((await removeMember({ params, request: request('DELETE') })).status).toBe(204)
  expect(current.members).toEqual(['owner'])
  expect((await removeMember({ params, request: request('DELETE') })).status).toBe(409)
  expect((await revokeMember({ params: team, request: request('DELETE') })).status).toBe(409)
  current = { ...current, directOwners: [], version: 8 }
  const req = request('PUT')
  req.headers.set('if-match', '"8"')
  roster.mockResolvedValue({ status: 'ok', version: 8, members: [] })
  inspect.mockResolvedValue({ status: 'ok', ownership: current })
  expect((await grantMember({ params: team, request: req.clone() })).status).toBe(403)
  expect((await addMember({ params, request: req })).status).toBe(403)
  expect(save).not.toHaveBeenCalled()
  expect(current.version).toBe(8)
})
it('limits organization reads to inspected direct memberships and rejects role disclosure after revocation', async () => {
  const get = () =>
    readMember({
      params,
      request: new Request('https://example.org/api/orgs/studio/memberships/alice'),
    })
  expect((await get()).status).toBe(404)
  inspect.mockResolvedValueOnce({
    status: 'ok',
    ownership: { version: 9, members: ['uid'], directOwners: ['uid'] },
  })
  expect(await (await get()).json()).toMatchObject({
    role: 'admin',
    state: 'active',
    version: 9,
    organization: { login: 'studio', id: accountId, url: 'https://example.org/api/orgs/studio' },
    user: { login: 'alice', id: 'uid', html_url: 'https://example.org/alice' },
  })
  inspect.mockResolvedValueOnce({ status: 'forbidden' })
  expect((await get()).status).toBe(403)
  expect(write).not.toHaveBeenCalled()
})
it('never upgrades indirect team membership or a stale maintainer marker to a direct membership', async () => {
  const get = () =>
    readTeamMember({
      params: team,
      request: new Request('https://example.org/api/orgs/studio/teams/crew/memberships/alice'),
    })
  roster.mockResolvedValueOnce({
    status: 'ok',
    version: 8,
    members: [],
    maintainers: ['uid'],
    inheritedMembers: [{ uid: 'uid', sources: ['child'] }],
  })
  expect((await get()).status).toBe(404)
  roster.mockResolvedValueOnce({ status: 'forbidden' })
  expect((await get()).status).toBe(403)
  expect(await (await get()).json()).toMatchObject({ role: 'member', state: 'active', version: 7 })
  expect(teamWrite).not.toHaveBeenCalled()
})
