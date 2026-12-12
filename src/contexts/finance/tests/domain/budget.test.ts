import assert from 'node:assert/strict'
import test from 'node:test'
import {
  availableBudget,
  moveAllocation,
  resizeBudget,
  type Budget,
} from '../../domain/budget/budget.ts'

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

test('階層預算守恆，消耗不得再次撥配或收回', () => {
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

test('拒絕跨企業、錯誤父層、歸附世代、超額及不安全整數', () => {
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
