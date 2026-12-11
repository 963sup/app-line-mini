import assert from 'node:assert/strict'
import test from 'node:test'
import * as v from 'valibot'
import { contract } from '../../../contracts/operations/contract/write-contract.contract.ts'
import { registrationFingerprint } from '../../../domain/contract/contract.ts'

const fields = { name: '服務', quantity: '1', unit: '次', priceMinor: '100', currency: 'TWD' }
const scope = {
  repositoryId: 'repo',
  requestId: 'request',
  fileId: 'a'.repeat(64),
  revisionId: 'b'.repeat(64),
}
const create = { ...scope, title: '合約', partyA: '甲', partyB: '乙', terms: '原約定' }
const revise = { ...scope, contractId: 'c'.repeat(64), expectedVersion: 1 }

test('登錄與追加契約接受各自缺少、空白及明確約定的交付與驗收條件，保留相容字串', () => {
  for (const [schema, base] of [
    [contract.actions.create.input, create],
    [contract.actions.revise.input, revise],
  ] as const) {
    for (const patch of [
      {},
      { delivery: '', acceptance: '' },
      { delivery: ' ', acceptance: ' \t' },
      { delivery: '  2027-01-01  ' },
      { acceptance: '  文件核對  ' },
      { delivery: '交付', acceptance: '驗收' },
    ]) {
      const item = { ...fields, ...patch }
      const nested = v.parse(schema, { ...base, items: [item] })
      const flat = v.parse(schema, { ...base, ...item })
      assert.equal(nested.items[0]?.delivery, patch.delivery?.trim() ?? '')
      assert.equal(nested.items[0]?.acceptance, patch.acceptance?.trim() ?? '')
      assert.deepEqual(flat, nested)
    }
    const missing = v.parse(schema, { ...base, items: [fields] })
    const blank = v.parse(schema, {
      ...base,
      items: [{ ...fields, delivery: ' ', acceptance: '' }],
    })
    assert.equal(registrationFingerprint(missing), registrationFingerprint(blank))
    for (const key of ['delivery', 'acceptance']) {
      for (const value of [null, 12, [], 'x'.repeat(513)]) {
        const invalid = { ...fields, [key]: value }
        assert.equal(v.safeParse(schema, { ...base, items: [invalid] }).success, false)
        assert.equal(v.safeParse(schema, { ...base, ...invalid }).success, false)
      }
      const boundary = { ...fields, [key]: 'x'.repeat(512) }
      assert.equal(v.safeParse(schema, { ...base, items: [boundary] }).success, true)
    }
    for (const patch of [
      { name: '' },
      { quantity: '0' },
      { unit: '' },
      { priceMinor: '-1' },
      { currency: 'XX' },
    ])
      assert.equal(
        v.safeParse(schema, { ...base, items: [{ ...fields, ...patch }] }).success,
        false,
      )
    assert.equal(v.safeParse(schema, { ...base, items: [] }).success, false)
  }
})
