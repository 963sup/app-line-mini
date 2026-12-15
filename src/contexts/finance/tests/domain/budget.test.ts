import { checkoutEstimate } from '../../domain/disbursement/disbursement.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  availableBudget,
  isBudgetValid,
  moveAllocation,
  resizeBudget,
  setCheckoutRate,
} from '../../domain/budget/budget.ts'
import type { Budget } from '../../domain/budget/budget.ts'

const root: Budget = {
  enterpriseId: 'enterprise:a',
  capacity: 100,
  allocated: 0,
  consumed: 0,
  version: 1,
  affiliationVersion: 0,
  ownerGeneration: 0,
}
const org: Budget = {
  ...root,
  organizationId: 'organization:b',
  capacity: 0,
  affiliationVersion: 2,
}
const repo: Budget = { ...org, repositoryId: 'repo', ownerGeneration: 3 }

void test('階層預算守恆，消耗不得再次撥配或收回', () => {
  const allocation = moveAllocation(root, org, 80)!
  assert.equal(availableBudget(allocation.parent), 20)
  const child = moveAllocation(allocation.child, repo, 50)!
  assert.equal(availableBudget(child.parent), 30)
  const spent = { ...child.child, consumed: 30 }
  assert.equal(availableBudget(spent), 20)
  assert.equal(moveAllocation(child.parent, spent, -21), undefined)
  assert.equal(moveAllocation(allocation.parent, child.parent, -31), undefined)
  const reclaimed = moveAllocation(child.parent, spent, -20)!
  assert.equal(reclaimed.child.capacity, 30)
  assert.equal(reclaimed.parent.allocated, 30)
  assert.equal(availableBudget(reclaimed.parent), 50)
  assert.equal(
    20 + availableBudget(reclaimed.parent) + availableBudget(reclaimed.child) + spent.consumed,
    100,
  )
  assert.equal(resizeBudget(allocation.parent, 79), undefined)
})

void test('拒絕跨企業、錯誤父層、歸附世代、超額及不安全整數', () => {
  assert.equal(moveAllocation(root, org, 101), undefined)
  assert.equal(moveAllocation(root, repo, 1), undefined)
  assert.equal(moveAllocation(root, { ...org, enterpriseId: 'enterprise:other' }, 1), undefined)
  assert.equal(
    moveAllocation({ ...org, capacity: 50 }, { ...repo, affiliationVersion: 3 }, 1),
    undefined,
  )
  assert.equal(moveAllocation(root, org, 0), undefined)
  assert.equal(moveAllocation(root, org, 1.5), undefined)
  assert.equal(moveAllocation(root, org, Number.MAX_SAFE_INTEGER + 1), undefined)
  assert.equal(resizeBudget(root, -1), undefined)
  assert.equal(resizeBudget({ ...root, version: Number.MAX_SAFE_INTEGER }, 101), undefined)
})

void test('簽退試算只計完整區間，版次固定，超出安全整數保留人工審核', () => {
  const rate = { points: 7, intervalMinutes: 15 }
  assert.equal(setCheckoutRate(org, rate), undefined)
  for (const points of [0, -1, 0.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(setCheckoutRate(repo, { ...rate, points }), undefined)
    assert.equal(setCheckoutRate(repo, { ...rate, intervalMinutes: points }), undefined)
  }
  const rated = setCheckoutRate(repo, rate)!
  assert.deepEqual(rated.checkoutRate, { ...rate, version: 2 })
  assert.equal(isBudgetValid({ ...rated, checkoutRate: { ...rate, version: 3 } }), false)
  assert.equal(
    isBudgetValid({ ...rated, checkoutRate: { ...rate, intervalMinutes: 0, version: 2 } }),
    false,
  )
  const estimate = (ms: number) => checkoutEstimate(rated.checkoutRate!, ms).suggestedPoints
  assert.equal(estimate(899999), 0)
  assert.equal(estimate(900000), 7)
  assert.equal(estimate(2700001), 21)
  assert.equal(
    checkoutEstimate({ ...rated.checkoutRate, points: Number.MAX_SAFE_INTEGER }, 1800000)
      .suggestedPoints,
    null,
  )
  const resized = resizeBudget(rated, 80)!
  assert.deepEqual(resized.checkoutRate, rated.checkoutRate)
  assert.equal(setCheckoutRate(resized, null)?.checkoutRate, undefined)
})
