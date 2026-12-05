import test from 'node:test'
import assert from 'node:assert/strict'
import { execute } from '../../application/queries/list-issues.ts'
import { parse } from '../../adapters/in/list-issues.input.ts'

test('Issue 清單永遠明確限定來源 Repository', async () => {
  assert.throws(() => parse({ ownerId: 'owner' }))
  const { repositoryId } = parse({ repositoryId: 'repo' })
  const result = await execute(repositoryId, false, async (id) => {
    assert.equal(id, 'repo')
    return []
  })
  assert.deepEqual(result, { status: 'ok', canManage: false, issues: [] })
})
