import assert from 'node:assert/strict'
import test from 'node:test'
import { availableBudget, capacitySummary, validCapacity } from '../../domain/financial/capacity.ts'
import { financialReceipt, matchesGrant, matchesReversal } from '../../domain/financial/receipt.ts'

void test('額度扣除撥配和直接耗用，摘要保留雙世代且不揭露費率', () => {
  const budget = {
    enterpriseId: 'e',
    organizationId: 'o',
    repositoryId: 'r',
    version: 3,
    ownerGeneration: 1,
    affiliationVersion: 2,
    capacity: 100,
    allocated: 60,
    consumed: 40,
  }
  assert.equal(validCapacity(budget), true)
  const source = { ...budget, checkoutRate: { points: 5 }, privateValue: 1 }
  assert.deepEqual(capacitySummary(source), { budget, available: 0 })
  assert.equal(availableBudget({ ...budget, consumed: 10 }), 30)
  for (const consumed of [41, -1, 0.5, NaN, Number.MAX_SAFE_INTEGER + 1])
    assert.equal(validCapacity({ ...budget, consumed }), false)
})
void test('交易引用限具名意圖，對帳只比對原發放及其等額沖銷', () => {
  const target = {
    transactionId: 't',
    financeIntentId: 'i',
    enterpriseId: 'e',
    organizationId: 'o',
    userId: 'u',
  }
  const row = {
    id: 't',
    type: 'grant',
    delta: 7,
    financeIntentId: 'i',
    sourceOrganizationId: 'o',
    balanceAfter: 111,
    version: 9,
    reason: 'private',
  } as const
  const grant = financialReceipt(target, row)
  assert.ok(grant)
  assert.deepEqual(grant, { id: 't', delta: 7, type: 'grant', reversalOf: undefined })
  for (const field of ['transactionId', 'financeIntentId', 'organizationId'])
    assert.equal(financialReceipt({ ...target, [field]: 'other' }, row), undefined)
  assert.equal(matchesGrant(grant, 't', 7), true)
  assert.equal(matchesGrant(grant, 't', 8), false)
  const reversal = { type: 'reverse', delta: -7, id: 'r', reversalOf: 't' } as const
  assert.equal(matchesReversal(reversal, 'r', grant), true)
  const zero = { ...grant, delta: 0 }
  assert.equal(matchesGrant(zero, 't', 0), false)
  assert.equal(matchesReversal({ ...reversal, delta: 0 }, 'r', zero), false)
  assert.deepEqual(
    financialReceipt({ ...target, transactionId: 'r' }, { ...row, ...reversal }),
    reversal,
  )
  for (const change of [
    { reversalOf: 'other' },
    { delta: 7 },
    { id: 't' },
    { type: 'deduct' as const },
  ])
    assert.equal(matchesReversal({ ...reversal, ...change }, 'r', grant), false)
})
