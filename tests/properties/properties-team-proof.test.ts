import { expect, test, vi } from 'vitest'
import { parse, safeParse } from 'valibot'
import { manageTeams } from '../../src/contexts/governance/contracts/organization-application.api.ts'
import type { TeamManagement } from '../../src/contexts/governance/contracts/organization-application.api.ts'
import type { Team } from '../../src/contexts/governance/contracts/organization-persistence.api.ts'
import { manageTeamsContract } from '../../src/contexts/governance/contracts/organization-team-manage-teams.contract.ts'

const accountId = 'organization:aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const root = {
  id: accountId + '/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  ownerAccountId: accountId,
  name: 'Parent',
  visible: true,
  members: ['m'],
  maintainers: ['m'],
  incarnation: 'parent-v1',
}
const leaf = {
  ...root,
  id: accountId + '/cccccccc-cccc-cccc-cccc-cccccccccccc',
  name: 'Leaf',
  description: 'Prior',
  incarnation: 'child-v1',
}
const create = {
  action: 'create',
  teamId: leaf.id,
  name: ' Leaf ',
  parentTeamId: root.id,
  visible: true,
}
const remove = { action: 'delete', teamId: leaf.id }
const rename = { action: 'rename', teamId: leaf.id, name: ' New ' }
const hide = { action: 'visibility', teamId: leaf.id, visible: false }
const attach = { action: 'set-parent', teamId: leaf.id, parentTeamId: root.id }

function fixture(teams: Array<Team>) {
  const account = {
    kind: 'Organization' as const,
    id: accountId,
    version: 4,
    members: ['owner', 'm', 'u'],
    directOwners: ['owner', 'former'],
    teams: structuredClone(teams),
  }
  const commit = (id: string, version: number, next: Array<Team> | undefined) => {
    if (!next || account.id !== id || account.version !== version) return Promise.resolve(false)
    account.teams = next
    account.version++
    return Promise.resolve(true)
  }
  const save = vi.fn<TeamManagement['save']>((id, version, patch) =>
    commit(id, version, patch.teams),
  )
  const removeTeam = vi.fn<TeamManagement['removeTeam']>((id, version, _, next) =>
    commit(id, version, next),
  )
  const run = async (subject: string, command: object, expectedVersion = 4) => {
    const input = parse(manageTeamsContract.input, { accountId, expectedVersion, ...command })
    const result = await manageTeams(subject, input, {
      read: () => Promise.resolve(structuredClone(account)),
      save,
      removeTeam,
    })
    return parse(manageTeamsContract.output, result)
  }
  return { account, save, removeTeam, run }
}

test('every team edit requires the requested account, current role and observed version', async () => {
  const { account, run, save, removeTeam } = fixture([root, leaf])
  for (const command of [create, remove, rename, hide, attach]) {
    const input = { accountId, expectedVersion: 4, ...command }
    expect(safeParse(manageTeamsContract.input, { ...input, expectedVersion: 0 }).success).toBe(
      false,
    )
    expect(safeParse(manageTeamsContract.input, { ...input, teamId: 'bad' }).success).toBe(false)
    const other = 'organization:dddddddd-dddd-dddd-dddd-dddddddddddd'
    expect(safeParse(manageTeamsContract.input, { ...input, accountId: other }).success).toBe(false)
    expect(
      await run('owner', {
        ...command,
        accountId: other,
        teamId: command.teamId.replace(accountId, other),
        ...('parentTeamId' in command && { parentTeamId: root.id.replace(accountId, other) }),
      }),
    ).toEqual({ status: 'forbidden' })
    expect(await run('former', command)).toEqual({ status: 'forbidden' })
    expect(await run('u', command)).toEqual({ status: 'forbidden' })
    expect(await run('owner', command, 3)).toEqual({ status: 'conflict' })
  }
  const limited = fixture([
    { ...root, maintainers: [] },
    { ...leaf, maintainers: [] },
  ])
  for (const command of [create, remove, attach]) {
    expect(await limited.run('m', command)).toEqual({ status: 'forbidden' })
  }
  expect(save).not.toHaveBeenCalled()
  expect(removeTeam).not.toHaveBeenCalled()
  expect(account).toMatchObject({ teams: [root, leaf], version: 4 })
})

test('a rejected removal cannot bypass the link guard and recreation gets a different incarnation', async () => {
  const { account, run, save, removeTeam } = fixture([root])
  expect(await run('owner', { ...create, visible: false })).toEqual({ status: 'invalid' })
  expect(save).not.toHaveBeenCalled()
  expect(await run('owner', create)).toEqual({ status: 'ok', version: 5 })
  const created = account.teams[1]
  expect(created).toEqual({
    id: leaf.id,
    ownerAccountId: accountId,
    name: 'Leaf',
    visible: true,
    parentTeamId: root.id,
    members: ['owner'],
    maintainers: ['owner'],
    incarnation: expect.stringMatching(/^.+$/),
  })
  expect(await run('owner', create, 5)).toEqual({ status: 'conflict' })
  removeTeam.mockResolvedValueOnce(false)
  expect(await run('owner', { ...remove, teamId: root.id }, 5)).toEqual({ status: 'conflict' })
  expect(removeTeam).toHaveBeenCalledExactlyOnceWith(accountId, 5, root.id, [])
  removeTeam.mockClear()
  removeTeam.mockResolvedValueOnce(false)
  expect(await run('owner', remove, 5)).toEqual({ status: 'conflict' })
  expect(removeTeam).toHaveBeenCalledExactlyOnceWith(accountId, 5, leaf.id, [root])
  expect(account).toMatchObject({ teams: [root, created], version: 5 })
  expect(await run('owner', remove, 5)).toEqual({ status: 'ok', version: 6 })
  expect(account.teams).toEqual([root])
  expect(await run('owner', remove, 5)).toEqual({ status: 'conflict' })
  expect(await run('owner', create, 6)).toEqual({ status: 'ok', version: 7 })
  expect(account.teams[1].incarnation).not.toBe(created.incarnation)
})

test('maintainer edits keep identity and cannot publish a failed or stale write', async () => {
  const { run, account, save } = fixture([root, leaf])
  save.mockResolvedValueOnce(false)
  expect(await run('m', rename)).toEqual({ status: 'conflict' })
  expect(account).toMatchObject({ teams: [root, leaf], version: 4 })
  expect(await run('m', rename)).toEqual({ status: 'ok', version: 5 })
  expect(account.teams).toEqual([root, { ...leaf, name: 'New' }])
  expect(await run('m', hide)).toEqual({ status: 'conflict' })
  expect(await run('m', hide, 5)).toEqual({ status: 'ok', version: 6 })
  expect(account.teams).toEqual([root, { ...leaf, name: 'New', visible: false }])
  account.teams[1] = { ...account.teams[1], maintainers: [] }
  expect(await run('m', rename, 6)).toEqual({ status: 'forbidden' })
  expect(await run('m', hide, 6)).toEqual({ status: 'forbidden' })
  expect(save).toHaveBeenCalledTimes(3)
})

test('moving a team validates the entire lineage before writing and permits safe detachment', async () => {
  const { run, account, save } = fixture([root, leaf])
  expect(await run('owner', attach)).toEqual({ status: 'ok', version: 5 })
  expect(account.teams).toEqual([root, { ...leaf, parentTeamId: root.id }])
  expect(await run('owner', { ...attach, teamId: root.id, parentTeamId: leaf.id }, 5)).toEqual({
    status: 'invalid',
  })
  expect(await run('m', hide, 5)).toEqual({ status: 'invalid' })
  expect(save).toHaveBeenCalledTimes(1)
  expect(await run('owner', { ...attach, parentTeamId: null }, 5)).toEqual({
    status: 'ok',
    version: 6,
  })
  expect(account.teams).toEqual([root, leaf])
  const cyclic = fixture([{ ...root, parentTeamId: root.id }, leaf])
  expect(await cyclic.run('owner', attach)).toEqual({ status: 'invalid' })
  expect(cyclic.save).not.toHaveBeenCalled()
})

test('only an organization owner can change the default for future grants at the current team version', async () => {
  const { account, save, removeTeam } = fixture([root, leaf])
  const set = (subject: string, expectedVersion: number) =>
    manageTeams(
      subject,
      {
        accountId,
        expectedVersion,
        action: 'repository-default',
        teamId: leaf.id,
        defaultRepositoryRole: 'write',
      },
      { read: () => Promise.resolve(structuredClone(account)), save, removeTeam },
    )
  expect(await set('m', 4)).toEqual({ status: 'forbidden' })
  expect(await set('owner', 3)).toEqual({ status: 'conflict' })
  expect(save).not.toHaveBeenCalled()
  expect(await set('owner', 4)).toEqual({ status: 'ok', version: 5 })
  expect(account.teams).toEqual([root, { ...leaf, defaultRepositoryRole: 'write' }])
})
