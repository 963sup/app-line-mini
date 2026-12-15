import assert from 'node:assert/strict'
import test from 'node:test'
import {
  grantTeamAccess,
  revokeTeamAccess,
  setBasePermission,
} from '../../../application/commands/access/access-policy.ts'
import type { ManageRepositoryAccess } from '../../../application/ports/out/access/manage-access.ts'

void test('拒絕過期版本與不屬此組織的團隊', async () => {
  const port: ManageRepositoryAccess = {
    inspect() {
      return Promise.try(() => {
        return {
          version: 2,
          permission: 'none',
          teams: [{ id: 'team', name: 'Team' }],
          repositories: [],
        }
      })
    },
    setBase() {
      return Promise.try(() => {
        return assert.fail('must not write')
      })
    },
    teamRead() {
      return Promise.try(() => {
        return assert.fail('must not write')
      })
    },
  }
  assert.deepEqual(await setBasePermission({ expectedVersion: 1, permission: 'read' }, port), {
    status: 'conflict',
  })
  assert.deepEqual(
    await grantTeamAccess({ expectedVersion: 2, repositoryId: 'repo', teamId: 'other' }, port),
    { status: 'invalid' },
  )
})

void test('團隊授權與撤銷將同一資源及版本交給提交端', async () => {
  const changes: Array<'grant' | 'revoke'> = []
  const port: ManageRepositoryAccess = {
    inspect(repositoryId) {
      return Promise.try(() => {
        assert.equal(repositoryId, 'repo')
        return {
          version: 2,
          permission: 'none',
          teams: [{ id: 'team', name: 'Team' }],
          repositories: [],
        }
      })
    },
    setBase() {
      return Promise.try(() => {
        return assert.fail('unexpected base permission write')
      })
    },
    teamRead(repositoryId, version, teamId, change, role, accessVersion) {
      return Promise.try(() => {
        assert.deepEqual(
          { repositoryId, version, teamId, role, accessVersion },
          {
            repositoryId: 'repo',
            version: 2,
            teamId: 'team',
            role: 'write',
            accessVersion: 3,
          },
        )
        changes.push(change)
        return change === 'grant'
      })
    },
  }
  const input = {
    expectedVersion: 2,
    repositoryId: 'repo',
    teamId: 'team',
    role: 'write' as const,
    accessVersion: 3,
  }

  assert.deepEqual(await grantTeamAccess(input, port), { status: 'ok' })
  assert.deepEqual(await revokeTeamAccess(input, port), { status: 'conflict' })
  assert.deepEqual(changes, ['grant', 'revoke'])
})
