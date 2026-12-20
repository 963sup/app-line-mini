import { expect, test, vi } from 'vitest'
import {
  changeTeamMembership,
  readMembers,
  setMembershipVisibility,
} from '../../src/contexts/governance/contracts/organization-application.api.ts'
import { retainedTeams } from '../../src/contexts/governance/contracts/organization-persistence.api.ts'

const accountId = 'organization:a'
const teamId = accountId + '/one'
const team = {
  id: teamId,
  name: 'One',
  incarnation: 'g1',
  ownerAccountId: accountId,
  members: ['m', 'past'],
  maintainers: ['m', 'past', 'other'],
}
const roster = {
  kind: 'Organization' as const,
  id: accountId,
  version: 4,
  members: ['owner', 'm', 'other'],
  directOwners: ['owner'],
  publicMembers: ['other', 'past'],
  teams: [team],
}
const read = () => Promise.resolve(roster)

test('only a current member can change their own visibility at the observed version', async () => {
  const command = { accountId, expectedVersion: 4, userId: 'm', visible: true }
  const save = vi.fn(() => Promise.resolve(true))
  const store = { read, save }
  for (const subject of ['owner', 'past']) {
    const userId = subject === 'owner' ? 'm' : 'past'
    expect(await setMembershipVisibility(subject, { ...command, userId }, store)).toEqual({
      status: 'forbidden',
    })
  }
  expect(await setMembershipVisibility('m', { ...command, expectedVersion: 3 }, store)).toEqual({
    status: 'conflict',
  })
  expect(save).not.toHaveBeenCalled()
  expect(await setMembershipVisibility('m', command, store)).toEqual({ status: 'ok', version: 5 })
  expect(save).toHaveBeenCalledExactlyOnceWith(accountId, 4, { publicMembers: ['other', 'm'] })
  save.mockResolvedValueOnce(false)
  expect(
    await setMembershipVisibility('other', { ...command, userId: 'other', visible: false }, store),
  ).toEqual({ status: 'conflict' })
  expect(save).toHaveBeenLastCalledWith(accountId, 4, { publicMembers: [] })
})

test('a roster reader cannot recover hidden or expired memberships from disclosure markers', async () => {
  expect(await readMembers('m', { accountId }, read)).toEqual({
    status: 'ok',
    version: 4,
    membershipPublic: false,
    readOnly: true,
    members: ['m', 'other'],
    teams: [],
  })
  expect(await readMembers('past', { accountId }, read)).toEqual({ status: 'forbidden' })
  expect(await readMembers('owner', { accountId }, read)).toMatchObject({
    members: ['owner', 'm', 'other'],
    teams: [{ id: teamId, name: 'One' }],
  })
})

test('maintainers require concurrent account and team membership at read, grant and revoke', async () => {
  expect(await readMembers('m', { accountId, teamId }, read)).toMatchObject({
    members: ['m'],
    maintainers: ['m'],
    canAssignRole: false,
  })
  const save = vi.fn(() => Promise.resolve(true))
  const command = {
    action: 'grant' as const,
    userId: 'other',
    expectedVersion: 4,
    accountId,
    teamId,
  }
  for (const subject of ['other', 'past']) {
    expect(await changeTeamMembership(subject, command, { read, save })).toEqual({
      status: 'forbidden',
    })
  }
  expect(save).not.toHaveBeenCalled()
  expect(await changeTeamMembership('m', command, { read, save })).toEqual({
    status: 'ok',
    version: 5,
  })
  expect(save).toHaveBeenCalledExactlyOnceWith(accountId, 4, {
    teams: [
      expect.objectContaining({
        members: expect.arrayContaining(['m', 'other']),
        maintainers: ['m'],
      }),
    ],
  })
  expect(retainedTeams(roster, ['owner', 'other'])).toEqual([
    { ...team, members: [], maintainers: [] },
  ])
})
