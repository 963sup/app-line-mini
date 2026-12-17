import { operationOutputFor } from '../../../../../core/operation/contract.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import * as v from 'valibot'
import { contract } from '../../../contracts/operations/project-item/manage-issue-items.contract.ts'

void test('Project 收錄與解除依原請求驗證各自的欄位與結果', () => {
  const add = { action: 'add', projectId: 'project', issueId: 'issue' } as const
  const remove = { action: 'remove', projectId: 'project', itemId: 'item' } as const
  assert.deepEqual(v.parse(contract.input, { ...add, itemId: 'ignored' }), add)
  assert.deepEqual(v.parse(contract.input, { ...remove, issueId: 'ignored' }), remove)
  for (const input of [
    { ...add, issueId: ' ' },
    { ...remove, itemId: undefined },
    { ...add, action: 'move' },
  ])
    assert.equal(v.safeParse(contract.input, input).success, false)
  assert.equal(v.safeParse(operationOutputFor(contract, add), { status: 'ok' }).success, false)
  assert.deepEqual(v.parse(operationOutputFor(contract, add), { status: 'ok', itemId: 'item' }), {
    status: 'ok',
    itemId: 'item',
  })
  assert.deepEqual(v.parse(operationOutputFor(contract, remove), { status: 'ok' }), {
    status: 'ok',
  })
  assert.equal(
    v.safeParse(operationOutputFor(contract, remove), { status: 'conflict' }).success,
    false,
  )
})
