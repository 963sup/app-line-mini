import assert from 'node:assert/strict'
import test from 'node:test'
import { manageAccess } from '../../../application/commands/access/manage-access.ts'
import type { ManageRepositoryAccess } from '../../../application/ports/out/access/manage-access.ts'

test('拒絕過期版本與不屬此組織的團隊', async () => {
  const port: ManageRepositoryAccess = {
    async inspect() {
      return {
        version: 2,
        permission: 'none',
        teams: [{ id: 'team', name: 'Team' }],
        repositories: [],
      }
    },
    async setBase() {
      return assert.fail('must not write')
    },
    async teamRead() {
      return assert.fail('must not write')
    },
  }
  assert.deepEqual(
    await manageAccess({ action: 'set-base', expectedVersion: 1, permission: 'read' }, port),
    { status: 'conflict' },
  )
  assert.deepEqual(
    await manageAccess(
      { action: 'grant', expectedVersion: 2, repositoryId: 'repo', teamId: 'other' },
      port,
    ),
    { status: 'invalid' },
  )
})
