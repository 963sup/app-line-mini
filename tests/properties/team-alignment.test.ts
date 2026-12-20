import { visibleTeams } from '../../src/contexts/governance/organization/contracts/application.ts'
import { expect, it, vi } from 'vitest'
import { parse, safeParse } from 'valibot'
import { manageTeamsContract } from '../../src/contexts/governance/organization/contracts/operations/team/manage-teams.contract.ts'
import { manageTeams } from '../../src/contexts/governance/organization/application/commands/team/manage-teams.ts'
import { disclosedRoster } from '../../src/contexts/governance/organization/domain/membership/disclosure.ts'
import type { TeamManagement } from '../../src/contexts/governance/organization/contracts/application.ts'

const org = 'organization:aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const ent = 'enterprise:bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
const suffix = '/cccccccc-cccc-cccc-cccc-cccccccccccc'
const parent = {
  id: org + suffix,
  name: 'p',
  incarnation: 'g1',
  ownerAccountId: org,
  members: ['m'],
  maintainers: ['m'],
  visible: true,
}
const child = {
  ...parent,
  id: org + '/dddddddd-dddd-dddd-dddd-dddddddddddd',
  name: 'c',
  members: ['m', 'u'],
  parentTeamId: parent.id,
}
const enterprise = {
  kind: 'Enterprise' as const,
  id: ent,
  version: 3,
  members: ['e'],
  directOwners: ['e'],
  teams: [
    {
      name: parent.name,
      visible: true as const,
      id: ent + suffix,
      incarnation: 'g1',
      ownerAccountId: ent,
      members: ['e'],
    },
  ],
}
const state = {
  kind: 'Organization' as const,
  id: org,
  enterpriseId: ent,
  version: 1,
  members: ['o', 'm', 'u'],
  directOwners: ['o'],
  teams: [parent, child],
}
function fixture(current: typeof state & { membersCanCreateTeams?: boolean } = state) {
  const save = vi.fn<TeamManagement['save']>().mockResolvedValue(true)
  const removeTeam = vi.fn<TeamManagement['removeTeam']>().mockResolvedValue(true)
  const run = (actor: string, fields: object) =>
    manageTeams(
      actor,
      parse(manageTeamsContract.input, { accountId: org, expectedVersion: 1, ...fields }),
      { read: (id) => Promise.resolve(id === org ? current : enterprise), save, removeTeam },
    )
  return { save, removeTeam, run }
}
it('only owners configure team creation and member-created teams grant maintainer to the creator', async () => {
  const { run, save } = fixture()
  const policy = { action: 'creation-policy', membersCanCreateTeams: false }
  expect(await run('u', policy)).toEqual({ status: 'forbidden' })
  expect(await run('o', { ...policy, expectedVersion: 2 })).toEqual({ status: 'conflict' })
  expect(save).not.toHaveBeenCalled()
  expect(await run('o', policy)).toEqual({ status: 'ok', version: 2 })
  expect(save).toHaveBeenCalledWith(org, 1, { membersCanCreateTeams: false }, undefined)
  const create = {
    action: 'create',
    name: 'test',
    teamId: org + '/eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
  }
  expect(await fixture({ ...state, membersCanCreateTeams: false }).run('u', create)).toEqual({
    status: 'forbidden',
  })
  expect(await run('u', create)).toMatchObject({ status: 'ok' })
  expect(save.mock.calls.at(-1)?.[2].teams?.at(-1)).toMatchObject({
    members: ['u'],
    maintainers: ['u'],
  })
})
it('validates enterprise visibility and checks enterprise authority independently from local ownership', async () => {
  const { run, save } = fixture()
  const teamId = ent + suffix
  expect(
    safeParse(manageTeamsContract.input, {
      accountId: ent,
      action: 'create',
      teamId,
      name: 'x',
      visible: false,
      expectedVersion: 3,
    }).success,
  ).toBe(false)
  expect(await run('o', { action: 'link', teamId })).toEqual({ status: 'forbidden' })
  expect(await run('e', { action: 'link', teamId })).toMatchObject({ status: 'ok' })
  expect(save).toHaveBeenCalledExactlyOnceWith(
    org,
    1,
    { linkedTeams: [teamId] },
    { id: ent, version: 3 },
  )
})
it('maintainers need both scopes to nest and cannot delete parents', async () => {
  const move = { action: 'set-parent', teamId: child.id, parentTeamId: parent.id }
  expect(
    await fixture({ ...state, teams: [{ ...parent, maintainers: [] }, child] }).run('m', move),
  ).toMatchObject({ status: 'forbidden' })
  const { run, removeTeam } = fixture()
  expect(await run('m', move)).toMatchObject({ status: 'ok' })
  expect(await run('m', { action: 'delete', teamId: parent.id })).toMatchObject({
    status: 'forbidden',
  })
  expect(await run('o', { action: 'delete', teamId: parent.id })).toMatchObject({ status: 'ok' })
  expect(removeTeam).toHaveBeenCalledExactlyOnceWith(org, 1, parent.id, [])
})
it('distinguishes descendants from direct members and excludes hidden edges', () => {
  expect(disclosedRoster('o', state, parent.id)).toMatchObject({
    members: ['m'],
    inheritedMembers: [{ uid: 'u', sources: ['c'] }],
  })
  expect(
    disclosedRoster('o', { ...state, teams: [parent, { ...child, visible: false }] }, parent.id),
  ).not.toHaveProperty('inheritedMembers')
})

it('local owners can administer teams without joining, without inheriting enterprise access', async () => {
  const remote = enterprise.teams[0]
  const read = (id: string) =>
    Promise.resolve(
      id === org
        ? { ...state, linkedTeams: [remote.id], teams: [{ ...parent, visible: false }] }
        : enterprise,
    )
  expect((await visibleTeams('o', org, read)).map((t) => t.id)).toEqual([parent.id])
  expect(await visibleTeams('u', org, read)).toEqual([])
  expect(await visibleTeams('o', org, read, () => false)).toEqual([])
})
