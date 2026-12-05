import assert from 'node:assert/strict'
import test from 'node:test'
import { execute } from '../../application/commands/manage-access.ts'
import type { Port } from '../../application/ports/out/manage-access.ts'

test('拒絕過期版本與不屬此組織的團隊', async () => {
  const port: Port = {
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
    await execute({ action: 'set-base', expectedVersion: 1, permission: 'read' }, port),
    { status: 'conflict' },
  )
  assert.deepEqual(
    await execute(
      { action: 'grant', expectedVersion: 2, repositoryId: 'repo', teamId: 'other' },
      port,
    ),
    { status: 'invalid' },
  )
})
