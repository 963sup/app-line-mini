import {
  mayChangePoints,
  setPointsAuthorization,
} from '../../../../domain/financial/points/authorization/points-authorization.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applyPointsDelta,
  initialPointsAccount,
} from '../../../../domain/financial/points/account/points-account.ts'
import {
  matchesPointsIntent,
  pointsReceiptIdentity,
  recordPointsTransaction,
} from '../../../../domain/financial/points/transaction/points-transaction.ts'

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
  for (const original of [
    { ...next.transaction, delta: -100 },
    { ...next.transaction, type: 'deduct' as const },
  ])
    assert.equal(
      recordPointsTransaction(next.account, reverse, 'owner', 'r', 2, original),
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

void test('積分授權版本用盡仍允許當前隸屬的原樣重送', () => {
  const version = Number.MAX_SAFE_INTEGER
  const previous = {
    version,
    enterpriseId: 'e',
    organizationId: 'o',
    affiliationVersion: 1,
    enabled: true,
    changedBy: 'a',
    changedAt: 0,
  }
  assert.equal(setPointsAuthorization('e', 'o', 1, previous, version, true, 'a', 1), previous)
  assert.equal(setPointsAuthorization('e', 'o', 1, previous, version, false, 'a', 1), undefined)
  assert.equal(setPointsAuthorization('e', 'o', 2, previous, version, true, 'a', 1), undefined)
})

void test('同帳戶發放與扣除共用請求識別，沖銷只依原交易去重，意圖比對獨立處理', () => {
  const grant = { action: 'grant', amount: 1, requestId: 'same', reason: 'reward' } as const
  const reverse = { action: 'reverse', transactionId: 'same', reason: 'correction' } as const
  assert.deepEqual(pointsReceiptIdentity(grant), ['request', 'same'])
  assert.deepEqual(
    pointsReceiptIdentity({ ...grant, action: 'deduct' }),
    pointsReceiptIdentity(grant),
  )
  assert.deepEqual(pointsReceiptIdentity(reverse), ['reverse', 'same'])
  assert.deepEqual(
    pointsReceiptIdentity({ ...reverse, reason: 'other' }),
    pointsReceiptIdentity(reverse),
  )
  assert.notDeepEqual(
    pointsReceiptIdentity({ ...reverse, transactionId: 'other' }),
    pointsReceiptIdentity(reverse),
  )
})

void test('委派只能發放，撤銷後連發放也不能進行，歷史帳戶仍以組織識別', () => {
  for (const action of ['grant', 'deduct', 'reverse'] as const) {
    assert.equal(mayChangePoints(action, { canManage: false, canGrant: true }), action === 'grant')
    assert.equal(mayChangePoints(action, { canManage: false, canGrant: false }), false)
    assert.equal(mayChangePoints(action, { canManage: true, canGrant: false }), true)
  }
  assert.deepEqual(initialPointsAccount('enterprise:a', 'holder'), {
    enterpriseId: 'enterprise:a',
    userId: 'holder',
    balance: 0,
    version: 0,
  })
  assert.deepEqual(initialPointsAccount('organization:a', 'holder'), {
    organizationId: 'organization:a',
    userId: 'holder',
    balance: 0,
    version: 0,
  })
})
