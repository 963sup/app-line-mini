import {
  checkoutEstimate,
  planDisbursementReversal,
  planDisbursementReview,
  planDisbursementWithdrawal,
} from '../../domain/financial/disbursement.ts'
import type { Disbursement } from '../../domain/financial/disbursement.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  availableBudget,
  changeConsumption,
  isBudgetValid,
  matchesBudget,
  moveAllocation,
  parentBudgetIdentity,
  planBudgetChange,
  resizeBudget,
  setCheckoutRate,
} from '../../domain/financial/budget.ts'
import type { Budget } from '../../domain/financial/budget.ts'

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
  const spent = changeConsumption(child.child, 30)!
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

void test('預算路徑與兩個來源世代共同決定身分，不能用費率異動修補無效來源', () => {
  assert.ok(matchesBudget(repo, repo))
  assert.equal(matchesBudget(repo, { ...org, ownerGeneration: 3 }), false)
  assert.equal(matchesBudget(repo, { ...repo, affiliationVersion: 1 }), false)
  assert.equal(matchesBudget(repo, { ...repo, ownerGeneration: 4 }), false)
  assert.equal(matchesBudget(undefined, repo), false)
  assert.equal(matchesBudget({ ...repo, version: 0 }, repo), false)
  assert.ok(!isBudgetValid({ ...root, affiliationVersion: 1 }))
  assert.ok(!isBudgetValid({ ...org, ownerGeneration: 1 }))
  assert.ok(!isBudgetValid({ ...root, repositoryId: 'orphan' }))
  const rate = { points: 5, intervalMinutes: 1 }
  for (const invalid of [
    { ...repo, version: 0 },
    { ...repo, checkoutRate: { ...rate, version: 2 } },
  ]) {
    assert.equal(setCheckoutRate(invalid, rate), undefined)
    assert.equal(setCheckoutRate(invalid, null), undefined)
  }
})

void test('任一直接子層的額度不能大於父層已撥配額，其他子層可以保有餘額', () => {
  const child = { ...org, capacity: 80, consumed: 20 }
  for (const delta of [-10, 10]) {
    assert.equal(moveAllocation({ ...root, allocated: 79 }, child, delta), undefined)
    assert.equal(
      moveAllocation({ ...root, allocated: 90 }, child, delta)?.parent.allocated,
      90 + delta,
    )
  }
})

void test('小額撥配的合法區間與可用額守恆', () => {
  // A single child can neither shrink below its consumption nor exceed the entire parent.
  for (let capacity = 1; capacity <= 10; capacity++) {
    for (let allocated = 0; allocated <= capacity; allocated++) {
      for (let consumed = 0; consumed <= allocated; consumed++) {
        const parent = { ...root, capacity, allocated }
        const child = { ...org, capacity: allocated, consumed }
        for (let delta = -11; delta <= 11; delta++) {
          const target = allocated + delta
          const result = moveAllocation(parent, child, delta)
          if (delta === 0 || target < consumed || target > capacity) assert.equal(result, undefined)
          else
            assert.deepEqual(result, {
              parent: { ...parent, allocated: target, version: 2 },
              child: { ...child, capacity: target, version: 2 },
            })
        }
      }
    }
  }
})

void test('預算消耗與扣回保留子層撥配，拒絕越界、無效來源與版本溢位', () => {
  const budget = Object.freeze({ ...org, capacity: 10, allocated: 4, consumed: 3 })
  const spent = changeConsumption(budget, 3)!
  assert.deepEqual(spent, { ...budget, consumed: 6, version: 2 })
  assert.deepEqual(changeConsumption(spent, -6), { ...budget, consumed: 0, version: 3 })
  for (const delta of [0, 0.5, 4, -4, Number.MAX_SAFE_INTEGER + 1])
    assert.equal(changeConsumption(budget, delta), undefined)
  assert.equal(changeConsumption({ ...budget, consumed: 7 }, -1), undefined)
  assert.equal(changeConsumption({ ...budget, version: Number.MAX_SAFE_INTEGER }, 1), undefined)
})

void test('父層預算只繼承適用的歸附世代，企業根沒有父層', () => {
  assert.equal(parentBudgetIdentity(root), undefined)
  assert.deepEqual(parentBudgetIdentity(org), {
    enterpriseId: root.enterpriseId,
    affiliationVersion: 0,
    ownerGeneration: 0,
  })
  assert.deepEqual(parentBudgetIdentity(repo), {
    enterpriseId: repo.enterpriseId,
    organizationId: repo.organizationId,
    affiliationVersion: 2,
    ownerGeneration: 0,
  })
})

void test('財務裁決、撤回與沖銷規劃不變更來源，重送比對原意圖', () => {
  const claim: Disbursement = Object.freeze({
    ...repo,
    id: 'claim',
    kind: 'claim',
    beneficiaryId: 'u',
    submittedBy: 'u',
    amount: 3,
    reason: 'claim',
    state: 'pending',
    version: 1,
    submittedAt: 10,
  })
  const approve = { action: 'approve', version: 1 } as const
  assert.equal(planDisbursementReview(claim, 'u', approve, 20).status, 'forbidden')
  assert.equal(
    planDisbursementReview(claim, 'owner', { ...approve, amount: 4 }, 20).status,
    'invalid',
  )
  assert.equal(
    planDisbursementReview(claim, 'owner', { ...approve, version: 0 }, 20).status,
    'conflict',
  )
  const review = planDisbursementReview(claim, 'owner', approve, 20)
  assert.equal(review.status, 'ready')
  assert.equal(review.record.state, 'executed')
  assert.equal(review.record.transactionId, undefined)
  assert.equal(claim.state, 'pending')
  const executed = { ...review.record, transactionId: 'grant' }
  assert.equal(planDisbursementReview(executed, 'owner', approve, 21).status, 'replay')
  assert.equal(
    planDisbursementReview({ ...executed, version: 0 }, 'owner', { ...approve, version: -1 }, 21)
      .status,
    'conflict',
  )
  assert.equal(planDisbursementReview(executed, 'other', approve, 21).status, 'conflict')
  assert.equal(
    planDisbursementReversal(executed, 'owner', { version: 2, reason: ' ' }, 30).status,
    'invalid',
  )
  const reversal = planDisbursementReversal(executed, 'owner', { version: 2, reason: 'refund' }, 30)
  assert.equal(reversal.status, 'ready')
  assert.equal(reversal.amount, 3)
  assert.equal(reversal.transactionId, 'grant')
  assert.equal(reversal.record.reversalId, undefined)
  assert.equal(
    planDisbursementReversal(
      { ...reversal.record, reversalId: 'reverse' },
      'owner',
      { version: 2, reason: 'refund' },
      31,
    ).status,
    'replay',
  )
  assert.equal(planDisbursementWithdrawal(claim, 'other', 1, 20).status, 'forbidden')
  assert.equal(planDisbursementWithdrawal(claim, 'u', 1, 20).status, 'ready')
  assert.equal(planDisbursementWithdrawal(executed, 'u', 2, 30).status, 'conflict')
})

void test('新建及首次撥配為第一版，重覆建立、過期或錯置父子版次不能變更容量', () => {
  const rootId = { enterpriseId: root.enterpriseId, affiliationVersion: 0, ownerGeneration: 0 }
  const orgId = { ...rootId, organizationId: org.organizationId, affiliationVersion: 2 }
  const create = { action: 'create', amount: 100 } as const
  assert.deepEqual(planBudgetChange(rootId, create, undefined, undefined), {
    status: 'ok',
    next: root,
  })
  assert.deepEqual(planBudgetChange(rootId, create, root, undefined), { status: 'conflict' })
  const allocate = {
    action: 'allocate',
    amount: 60,
    parentVersion: 1,
    version: 0,
    affiliationVersion: 2,
    ownerGeneration: 0,
  } as const
  const funded = { ...org, capacity: 60 }
  const parent = { ...root, allocated: 60, version: 2 }
  assert.deepEqual(planBudgetChange(orgId, allocate, undefined, root), {
    status: 'ok',
    next: funded,
    nextParent: parent,
  })
  for (const action of ['recover', 'reclaim'] as const) {
    const request = { ...allocate, action }
    assert.deepEqual(planBudgetChange(orgId, request, undefined, root), { status: 'conflict' })
    assert.deepEqual(planBudgetChange(orgId, { ...request, version: 1 }, funded, parent), {
      status: 'conflict',
    })
    assert.deepEqual(planBudgetChange(orgId, { ...request, parentVersion: 2 }, funded, parent), {
      status: 'conflict',
    })
    assert.deepEqual(
      planBudgetChange(orgId, { ...request, version: 1, parentVersion: 2 }, funded, parent),
      {
        status: 'ok',
        next: { ...org, version: 2 },
        nextParent: { ...root, version: 3 },
      },
    )
  }
  assert.deepEqual(
    planBudgetChange(rootId, { action: 'adjust', amount: 59, version: 2 }, parent, undefined),
    { status: 'conflict' },
  )
  assert.deepEqual(
    planBudgetChange(rootId, { action: 'adjust', amount: 60, version: 2 }, parent, undefined),
    { status: 'ok', next: { ...parent, capacity: 60, version: 3 } },
  )
})
