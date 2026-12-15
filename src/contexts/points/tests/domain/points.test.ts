import test from 'node:test'
import assert from 'node:assert/strict'
import { applyPointsDelta } from '../../domain/account/points-account.ts'
import {
  matchesPointsIntent,
  recordPointsTransaction,
} from '../../domain/transaction/points-transaction.ts'

/** Verify pure ledger transitions without persistence or framework dependencies. */
void test('積分只允許非負安全整數與單調交易序號', () => {
  const account = { enterpriseId: 'enterprise:a', userId: 'member', balance: 10, version: 1 }
  assert.equal(applyPointsDelta(account, -11), undefined)
  assert.equal(applyPointsDelta(account, 0), undefined)
  assert.equal(applyPointsDelta(account, 0.1), undefined)
  assert.equal(applyPointsDelta(account, Number.MAX_SAFE_INTEGER), undefined)
  assert.equal(applyPointsDelta({ ...account, version: Number.MAX_SAFE_INTEGER }, 1), undefined)
  assert.deepEqual(applyPointsDelta(account, -10), { ...account, balance: 0, version: 2 })
})

void test('完整沖銷只能引用同一帳戶的原交易，重送需比對內容與操作者', () => {
  const account = { enterpriseId: 'enterprise:a', userId: 'member', balance: 0, version: 0 }
  const grant = { action: 'grant', amount: 100, reason: 'work', requestId: 'request' } as const
  const next = recordPointsTransaction(account, grant, 'owner', 'original', 1)
  assert.ok(next)
  assert.equal(matchesPointsIntent(next.transaction, grant, 'owner'), true)
  assert.equal(matchesPointsIntent(next.transaction, { ...grant, amount: 101 }, 'owner'), false)
  assert.equal(matchesPointsIntent(next.transaction, grant, 'other'), false)
  assert.equal(matchesPointsIntent(next.transaction, grant, 'owner', 'organization:b'), false)
  assert.equal(
    recordPointsTransaction(
      { organizationId: 'organization:a', userId: 'member', balance: 0, version: 0 },
      grant,
      'owner',
      'legacy',
      1,
    ),
    undefined,
  )
  const reverse = { action: 'reverse', transactionId: 'original', reason: 'correction' } as const
  assert.equal(
    recordPointsTransaction(
      { ...next.account, userId: 'other' },
      reverse,
      'owner',
      'r',
      2,
      next.transaction,
    ),
    undefined,
  )
  assert.equal(
    recordPointsTransaction(
      { ...next.account, balance: 99 },
      reverse,
      'owner',
      'r',
      2,
      next.transaction,
    ),
    undefined,
  )
  const result = recordPointsTransaction(next.account, reverse, 'owner', 'r', 2, next.transaction)
  assert.ok(result)
  assert.equal(result.account.balance, 0)
  assert.equal(result.transaction.reversalOf, 'original')
  assert.equal(
    recordPointsTransaction(
      result.account,
      { ...reverse, transactionId: 'r' },
      'owner',
      'r2',
      3,
      result.transaction,
    ),
    undefined,
  )
})
