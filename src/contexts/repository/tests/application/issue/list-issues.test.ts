import test from 'node:test'
import assert from 'node:assert/strict'
import { listIssues } from '../../../application/queries/issue/list-issues.ts'
import { parseIssueResource } from '../../../contracts/operations/issue/issue-resource.ts'

void test('Issue 清單永遠明確限定來源 Repository', async () => {
  assert.throws(() => parseIssueResource({ ownerId: 'owner', repositoryId: '' }))
  assert.throws(() => parseIssueResource({ ownerId: '', repositoryId: 'repo' }))
  const { repositoryId } = parseIssueResource({ ownerId: 'owner', repositoryId: 'repo' })
  const result = await listIssues(repositoryId, false, (id) =>
    Promise.try(() => {
      assert.equal(id, 'repo')
      return []
    }),
  )
  assert.deepEqual(result, { status: 'ok', canManage: false, issues: [] })
})
