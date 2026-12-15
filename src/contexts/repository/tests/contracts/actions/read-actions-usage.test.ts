import assert from 'node:assert/strict'
import test from 'node:test'
import * as v from 'valibot'
import { contract } from '../../../contracts/operations/actions/read-actions-usage.contract.ts'
import { readActionsUsageForActor } from '../../../../../bootstrap/operations/repository/actions/read-actions-usage.server.ts'

void test('僅接受單一儲存庫與具名讀者，驗證統計結果', async () => {
  assert.equal(v.safeParse(contract.input, {}).success, false)
  assert.equal(
    v.safeParse(contract.input, { subject: 'reader', repositoryId: 'a/b' }).success,
    false,
  )
  assert.equal(v.safeParse(contract.output, { status: 'ok', count: -1 }).success, false)
  assert.deepEqual(
    await readActionsUsageForActor({ subject: 'other' }, { subject: 'reader', repositoryId: 'a' }),
    { status: 'forbidden' },
  )
})
