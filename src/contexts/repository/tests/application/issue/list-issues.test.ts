import test from 'node:test'
import assert from 'node:assert/strict'
import { listIssues, readIssueSelection } from '../../../application/queries/issue/list-issues.ts'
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

void test('缺少來源權限時不載入 Issue，空清單與找不到指定編號分開', async () => {
  const target = { repositoryId: 'r', ownerId: 'o' }
  let reads = 0
  const ports = {
    access: () =>
      Promise.resolve({ ownerId: 'o', ownerVersion: null, ownerGeneration: 0, canTriage: true }),
    list: () => {
      reads++
      return Promise.resolve([])
    },
  }
  assert.deepEqual(
    await readIssueSelection('u', target, { ...ports, access: () => Promise.resolve(undefined) }),
    { status: 'not-found' },
  )
  assert.equal(reads, 0)
  assert.deepEqual(await readIssueSelection('u', target, ports), {
    status: 'ok',
    canManage: true,
    issues: [],
  })
  assert.deepEqual(await readIssueSelection('u', { ...target, detailNumber: 1 }, ports), {
    status: 'not-found',
  })
  assert.equal(reads, 2)
})
