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

void test('Issue 參與者合併作者、目前指派及留言作者', async () => {
  const { listIssueParticipants } =
    await import('../../../application/queries/issue/list-participants.ts')
  assert.deepEqual(
    listIssueParticipants({
      createdBy: 'a',
      assigneeId: 'b',
      comments: [
        { id: '1', body: '', authorId: 'a' },
        { id: '2', body: '', authorId: 'c' },
      ],
    }),
    ['a', 'b', 'c'],
  )
})
