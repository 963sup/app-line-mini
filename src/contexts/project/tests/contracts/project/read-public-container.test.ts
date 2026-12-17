import assert from 'node:assert/strict'
import test from 'node:test'
import * as v from 'valibot'
import { readPublicProjectSummaryContract as contract } from '../../../contracts/operations/project/read-public-container.contract.ts'

void test('公開專案摘要保留 Owner 範圍內的合法流水編號', () => {
  for (const number of ['1', '2147483647']) {
    const locator = { ownerId: 'owner', number }
    assert.deepEqual(v.parse(contract.input, locator), locator)
  }
  for (const number of ['0', '01', '2147483648']) {
    assert.throws(() => v.parse(contract.input, { ownerId: 'owner', number }))
  }
})

void test('公開專案回應只投影標題，並驗證成功與查無資料兩種結果', () => {
  assert.deepEqual(
    v.parse(contract.output, { status: 'ok', container: { title: 'Project', internal: true } }),
    { status: 'ok', container: { title: 'Project' } },
  )
  assert.deepEqual(v.parse(contract.output, { status: 'not-found' }), { status: 'not-found' })
  assert.equal(v.safeParse(contract.output, { status: 'ok', container: {} }).success, false)
})
