import test from 'node:test'
import assert from 'node:assert/strict'
import { execute } from '../../application/commands/manage-teams.ts'
import type { TeamManagement } from '../../application/ports/out/manage-teams.ts'

test('團隊建立限有效 Owner；新團隊只能選已有的同組織父團隊', async () => {
  const services: TeamManagement = {
    removeTeam: async () => assert.fail(),
    read: async () => ({ version: 1, members: ['a'], directOwners: ['a'] }),
    mayManage: subject => subject === 'a', save: async () => true,
  }
  const input = { action: 'create', accountId: 'organization:x', expectedVersion: 1, teamId: 'organization:x/y', name: '研發' } as const
  assert.equal((await execute('b', input, services)).status, 'forbidden')
  assert.equal((await execute('a', { ...input, parentTeamId: input.teamId }, services)).status, 'invalid')
  assert.equal((await execute('a', input, services)).status, 'ok')
})
