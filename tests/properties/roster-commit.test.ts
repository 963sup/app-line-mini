import { readMembersContract } from '../../src/contexts/governance/organization/contracts/operations/membership/read-members.contract.ts'
import { expect, test, vi } from 'vitest'
import { parse } from 'valibot'
import {
  changeOwnerEligibility,
  manageOwners,
  manageTeams,
  ownershipServices,
  readMembers,
  setMembershipVisibility,
} from '../../src/contexts/governance/organization/contracts/application.ts'
import type { TeamManagement } from '../../src/contexts/governance/organization/contracts/application.ts'
import { manageOwnersContract } from '../../src/contexts/governance/organization/contracts/operations/ownership/manage-owners.contract.ts'
import { manageTeamsContract } from '../../src/contexts/governance/organization/contracts/operations/team/manage-teams.contract.ts'
import { changeOwnerEligibilityContract } from '../../src/contexts/governance/organization/contracts/operations/membership/change-owner-eligibility.contract.ts'

const accountId = 'organization:11111111-1111-1111-1111-111111111111'
const enterpriseId = 'enterprise:22222222-2222-2222-2222-222222222222'
const teamId = enterpriseId + '/33333333-3333-3333-3333-333333333333'
const roster = {
  id: accountId,
  kind: 'Organization' as const,
  members: ['a', 'b'],
  directOwners: ['a'],
  version: 4,
}
const scope = { accountId, expectedVersion: 4 }
const unexpected = (): never => {
  throw Error('unexpected port')
}

test('owner operations preserve membership, apply one conditional replacement and reject stale authority', async () => {
  let current = structuredClone(roster)
  const replace = vi.fn<Parameters<typeof ownershipServices>[0]['replace']>(
    (id, version, facts) => {
      if (id !== accountId || version !== current.version) return Promise.resolve(false)
      current = { ...current, ...facts, version: version + 1 }
      return Promise.resolve(true)
    },
  )
  const services = ownershipServices(
    {
      read: () => Promise.resolve(structuredClone(current)),
      replace,
      save: unexpected,
      remove: unexpected,
      create: unexpected,
      createEnterprise: unexpected,
      matchesCreation: unexpected,
    },
    undefined,
    unexpected,
  )
  async function run(
    action: 'grant' | 'transfer' | 'remove' | 'revoke-owner',
    userId: string,
    expectedVersion: number,
    actor = 'a',
  ) {
    const input = { action, accountId, userId, expectedVersion }
    if (action === 'revoke-owner') {
      const req = parse(
        changeOwnerEligibilityContract.compatibilityAliases.revokeOwner.input,
        input,
      )
      return parse(
        changeOwnerEligibilityContract.output,
        await changeOwnerEligibility(actor, req, services.change),
      )
    }
    const req = parse(manageOwnersContract.input, input)
    return parse(manageOwnersContract.outputFor(req), await manageOwners(actor, req, services))
  }
  for (const action of ['grant', 'transfer', 'remove', 'revoke-owner'] as const) {
    expect(await run(action, 'b', 4, 'b')).toEqual({ status: 'forbidden' })
    expect(await run(action, 'b', 3)).toEqual({ status: 'conflict' })
  }
  expect(await run('grant', 'absent', 4)).toEqual({ status: 'invalid' })
  expect(await run('transfer', 'absent', 4)).toEqual({ status: 'invalid' })
  expect(await run('remove', 'a', 4)).toEqual({ status: 'last-owner' })
  expect(await run('revoke-owner', 'a', 4)).toEqual({ status: 'last-owner' })
  expect(replace).not.toHaveBeenCalled()
  replace.mockResolvedValueOnce(false)
  expect(await run('grant', 'b', 4)).toEqual({ status: 'conflict' })
  expect(current).toEqual(roster)
  expect(await run('grant', 'b', 4)).toEqual({ status: 'ok', version: 5 })
  expect(current.directOwners).toEqual(['a', 'b'])
  expect(await run('grant', 'b', 5)).toEqual({ status: 'ok', version: 5 })
  expect(await run('revoke-owner', 'b', 5)).toEqual({ status: 'ok', version: 6 })
  expect(current).toEqual({ ...roster, version: 6 })
  expect(await run('grant', 'b', 6)).toEqual({ status: 'ok', version: 7 })
  expect(await run('remove', 'b', 7)).toEqual({ status: 'ok', version: 8 })
  expect(current).toEqual({ ...roster, version: 8 })
  expect(await run('transfer', 'b', 8)).toEqual({ status: 'ok', version: 9 })
  expect(current).toEqual({ ...roster, directOwners: ['b'], version: 9 })
  expect(await run('transfer', 'b', 8)).toEqual({ status: 'forbidden' })
  expect(replace).toHaveBeenCalledTimes(6)
})

test('affiliation and link changes require both live owners and the exact enterprise revision at commit', async () => {
  const enterprise = {
    ...roster,
    id: enterpriseId,
    kind: 'Enterprise' as const,
    version: 7,
    teams: [{ id: teamId, name: 'A', ownerAccountId: enterpriseId, members: [] }],
  }
  for (const action of ['affiliate', 'detach', 'link', 'unlink'] as const) {
    const joining = action === 'affiliate'
    const adding = action === 'link'
    const existing = {
      ...roster,
      enterpriseId: joining ? null : enterpriseId,
      linkedTeams: adding || joining ? [] : [teamId],
    }
    const req = parse(manageTeamsContract.input, {
      ...scope,
      action,
      ...(joining || action === 'detach' ? { enterpriseId } : { teamId }),
    })
    const save = vi
      .fn<TeamManagement['save']>()
      .mockResolvedValueOnce(false)
      .mockResolvedValue(true)
    const run = async (first: boolean, second: boolean, version = 4) =>
      parse(
        manageTeamsContract.output,
        await manageTeams('a', req, {
          read: (id) =>
            Promise.resolve(
              id === accountId
                ? { ...existing, version, directOwners: first ? ['a'] : ['b'] }
                : { ...enterprise, directOwners: second ? ['a'] : ['b'] },
            ),
          save,
          removeTeam: unexpected,
        }),
      )
    expect(await run(false, true)).toEqual({ status: 'forbidden' })
    expect(await run(true, false)).toEqual({ status: 'forbidden' })
    expect(await run(true, true, 5)).toEqual({ status: 'conflict' })
    expect(save).not.toHaveBeenCalled()
    expect(await run(true, true)).toEqual({ status: 'conflict' })
    expect(await run(true, true)).toEqual({ status: 'ok', version: 5 })
    const expected = joining
      ? { enterpriseId, linkedTeams: [] }
      : action === 'detach'
        ? { enterpriseId: null, linkedTeams: [] }
        : { linkedTeams: adding ? [teamId] : [] }
    for (const call of save.mock.calls)
      expect(call).toEqual([accountId, 4, expected, { id: enterpriseId, version: 7 }])
    expect(save).toHaveBeenCalledTimes(2)
  }
})

test('a membership publication is visible only after commit and cannot outlive the reader', async () => {
  let state = { ...roster, members: ['a', 'b', 'c'], publicMembers: Array<string>() }
  const read = () => Promise.resolve(structuredClone(state))
  const save = vi.fn<Parameters<typeof setMembershipVisibility>[2]['save']>(
    (id, version, patch) => {
      if (id !== accountId || version !== state.version || !patch.publicMembers)
        return Promise.resolve(false)
      state = { ...state, publicMembers: patch.publicMembers, version: version + 1 }
      return Promise.resolve(true)
    },
  )
  const request = parse(changeOwnerEligibilityContract.actions['membership-visibility'].input, {
    ...scope,
    action: 'membership-visibility',
    userId: 'b',
    visible: true,
  })
  const publish = async () =>
    parse(
      changeOwnerEligibilityContract.output,
      await setMembershipVisibility('b', request, { read, save }),
    )
  const input = parse(readMembersContract.input, { accountId })
  const list = async () => parse(readMembersContract.output, await readMembers('c', input, read))
  expect(await list()).toMatchObject({ version: 4, members: ['c'] })
  save.mockResolvedValueOnce(false)
  expect(await publish()).toEqual({ status: 'conflict' })
  expect(await list()).toMatchObject({ version: 4, members: ['c'] })
  expect(await publish()).toEqual({ status: 'ok', version: 5 })
  expect(await publish()).toEqual({ status: 'conflict' })
  expect(await list()).toMatchObject({ version: 5, members: ['b', 'c'] })
  state = { ...state, version: 6, members: ['a', 'b'] }
  expect(await list()).toEqual({ status: 'forbidden' })
  expect(save).toHaveBeenCalledTimes(2)
})
