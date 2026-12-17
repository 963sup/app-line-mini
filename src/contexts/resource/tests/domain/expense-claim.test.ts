import test from 'node:test'
import assert from 'node:assert/strict'
import {
  canReviewExpenseClaim,
  changeExpenseClaim,
  summarizeApprovedExpenseClaims,
} from '../../domain/financial/expense-claim.ts'
import { expenseDecimal, expenseMinorUnits } from '../../domain/financial/expense-amount.ts'

void test('原幣金額精度與直接申報的安全整數上限', () => {
  assert.equal(expenseMinorUnits('999999999.99', 'TWD'), 99999999999)
  assert.equal(expenseMinorUnits('0.1', 'USD'), 10)
  assert.equal(expenseMinorUnits('1.00', 'JPY'), undefined)
  assert.equal(expenseMinorUnits('1.01', 'EUR'), undefined)
  assert.equal(expenseMinorUnits('0.00', 'USD'), undefined)
  assert.equal(expenseDecimal(1, 'USD'), '0.01')
  assert.equal(expenseDecimal(100, 'JPY'), 100)
  const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
  assert.equal(
    formatter.format(expenseDecimal(Number.MAX_SAFE_INTEGER, 'USD')),
    '$90,071,992,547,409.91',
  )
})

void test('核銷命令與清單共同驗證可審核狀態、身分和版本', () => {
  const claim = {
    id: 'a',
    version: 1,
    submitter: 'applicant',
    description: '交通',
    amount: 1,
    currency: 'JPY',
    evidence: { fileId: 'f', revisionId: 'r' },
    state: 'pending',
  } as const
  const approve = { ownerId: 'o', action: 'approve', id: 'a', version: 1 } as const
  assert.equal(changeExpenseClaim(claim, { ...approve, id: 'b' }, 'reviewer'), undefined)
  assert.equal(canReviewExpenseClaim(claim, 'reviewer'), true)
  for (const current of [
    { ...claim, state: 'approved' as const },
    { ...claim, state: 'rejected' as const },
    { ...claim, version: Number.MAX_SAFE_INTEGER },
    { ...claim, submitter: 'reviewer' },
  ]) {
    assert.equal(canReviewExpenseClaim(current, 'reviewer'), false)
    assert.equal(
      changeExpenseClaim(current, { ...approve, version: current.version }, 'reviewer'),
      undefined,
    )
  }
})

void test('已授權核准申報依原幣精確彙總，不將拒絕或待審納入', () => {
  const approved = {
    id: 'a',
    version: 2,
    submitter: 'u',
    description: '交通',
    amount: Number.MAX_SAFE_INTEGER,
    currency: 'TWD',
    evidence: { fileId: 'f', revisionId: 'r' },
    state: 'approved',
  } as const
  assert.deepEqual(
    summarizeApprovedExpenseClaims([
      approved,
      { ...approved, id: 'b' },
      { ...approved, id: 'c', currency: 'JPY', amount: 3 },
      { ...approved, id: 'd', state: 'rejected' },
      undefined,
    ]),
    [
      { currency: 'JPY', count: 1, minorUnits: '3' },
      { currency: 'TWD', count: 2, minorUnits: '18014398509481982' },
    ],
  )
})
