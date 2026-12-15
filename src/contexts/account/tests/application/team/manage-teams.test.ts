import test from 'node:test'
import assert from 'node:assert/strict'
import { manageTeams } from '../../../application/commands/team/manage-teams.ts'
import type { TeamManagement } from '../../../application/ports/out/team/manage-teams.ts'

void test('團隊建立限有效 Owner；新團隊只能選已有的同組織父團隊', async () => {
  const services: TeamManagement = {
    removeTeam: () => Promise.try(() => assert.fail()),
    read: () =>
      Promise.resolve({
        kind: 'Organization',
        id: 'organization:x',
        version: 1,
        members: ['a'],
        directOwners: ['a'],
      }),
    mayManage: (subject) => subject === 'a',
    save: () => Promise.resolve(true),
  }
  const input = {
    action: 'create',
    accountId: 'organization:x',
    expectedVersion: 1,
    teamId: 'organization:x/y',
    name: '研發',
  } as const
  assert.equal((await manageTeams('b', input, services)).status, 'forbidden')
  assert.equal(
    (await manageTeams('a', { ...input, parentTeamId: input.teamId }, services)).status,
    'invalid',
  )
  assert.equal((await manageTeams('a', input, services)).status, 'ok')
})

void test('變更父團隊拒絕自我、後代、跨組織、失權與過期版本，拒絕時不寫入', async () => {
  const accountId = 'organization:x'
  const teamId = accountId + '/parent'
  const child = accountId + '/child'
  const services: TeamManagement = {
    removeTeam: () => Promise.try(() => assert.fail()),
    read: () =>
      Promise.resolve({
        kind: 'Organization',
        id: accountId,
        version: 2,
        members: ['a'],
        directOwners: ['a'],
        teams: [
          { id: teamId, name: '家長', ownerAccountId: accountId, members: [] },
          { id: child, name: '小組', ownerAccountId: accountId, parentTeamId: teamId, members: [] },
        ],
      }),
    mayManage: (subject) => subject === 'a',
    save: () => Promise.try(() => assert.fail('拒絕時不應寫入')),
  }
  const input = {
    action: 'set-parent',
    accountId,
    teamId,
    expectedVersion: 2,
    parentTeamId: null,
  } as const
  for (const parentTeamId of [teamId, child, 'organization:y/team'])
    assert.equal((await manageTeams('a', { ...input, parentTeamId }, services)).status, 'invalid')
  assert.equal((await manageTeams('b', input, services)).status, 'forbidden')
  assert.equal(
    (await manageTeams('a', { ...input, expectedVersion: 1 }, services)).status,
    'conflict',
  )
})

void test('新建與移動部門都拒絕斷鏈、循環或跨公司的祖先，解除上級仍可修復關係', async () => {
  const accountId = 'organization:x'
  const teamId = accountId + '/child'
  const parentTeamId = accountId + '/parent'
  const base = { accountId, expectedVersion: 1, teamId, parentTeamId }
  const parent = { id: parentTeamId, name: 'Parent', ownerAccountId: accountId, members: ['a'] }
  for (const ancestor of ['missing', parentTeamId, teamId, 'foreign']) {
    const teams = [
      { ...parent, parentTeamId: ancestor },
      { ...parent, id: 'foreign', ownerAccountId: 'organization:y' },
    ]
    const services: TeamManagement = {
      read: () =>
        Promise.resolve({
          kind: 'Organization',
          id: accountId,
          version: 1,
          members: ['a'],
          directOwners: ['a'],
          teams,
        }),
      mayManage: () => true,
      save: () => Promise.try(() => assert.fail('不可提交無效的部門關係')),
      removeTeam: () => Promise.try(() => assert.fail()),
    }
    assert.equal(
      (await manageTeams('a', { ...base, action: 'create', name: 'Child' }, services)).status,
      'invalid',
    )
    teams.push({ ...parent, id: teamId })
    assert.equal(
      (await manageTeams('a', { ...base, action: 'set-parent' }, services)).status,
      'invalid',
    )
    services.save = (_id, _version, patch) =>
      Promise.try(() => {
        assert.deepEqual(patch.teams?.[0], parent)
        return true
      })
    assert.equal(
      (
        await manageTeams(
          'a',
          { ...base, action: 'set-parent', teamId: parentTeamId, parentTeamId: null },
          services,
        )
      ).status,
      'ok',
    )
  }
})
