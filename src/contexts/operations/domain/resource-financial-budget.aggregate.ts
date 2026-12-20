import { isPositivePoints } from './resource-financial-receipt.vo.ts'
import type { Capacity } from './resource-financial-capacity.vo.ts'
import { isValidCapacity } from './resource-financial-capacity.vo.ts'
/** An allocation identifies a resource path, not a Points account. */
export type BudgetScope = Readonly<{
  enterpriseId: string
  organizationId?: string
  repositoryId?: string
}>

export type BudgetGeneration = Readonly<{
  affiliationVersion: number
  ownerGeneration: number
}>

/** A resource path alone cannot identify an allocation across ownership changes. */
export type BudgetIdentity = BudgetScope & BudgetGeneration

/** Capacity includes all outstanding child allocations, even those already consumed by children. */
export type Budget = BudgetIdentity &
  Capacity &
  Readonly<{
    checkoutRate?: CheckoutRate
    version: number
  }>

function isNonNegativeSafeInteger(value: number) {
  return Number.isSafeInteger(value) && value >= 0
}

function isValidCheckoutRate(rate: Omit<CheckoutRate, 'version'>) {
  return (
    isNonNegativeSafeInteger(rate.points) &&
    rate.points > 0 &&
    isNonNegativeSafeInteger(rate.intervalMinutes) &&
    rate.intervalMinutes > 0
  )
}

function hasValidBudgetPath(budget: Budget) {
  const { organizationId, repositoryId, affiliationVersion, ownerGeneration } = budget
  const affiliation = organizationId
    ? isNonNegativeSafeInteger(affiliationVersion)
    : affiliationVersion === 0
  const ownership = repositoryId
    ? !!organizationId && isNonNegativeSafeInteger(ownerGeneration)
    : ownerGeneration === 0
  return affiliation && ownership
}

function hasValidInstalledCheckoutRate(budget: Budget) {
  const { checkoutRate: rate } = budget as { checkoutRate?: CheckoutRate | null }
  if (rate === undefined) return true
  return (
    !!budget.repositoryId &&
    !!rate &&
    isValidCheckoutRate(rate) &&
    isNonNegativeSafeInteger(rate.version) &&
    rate.version > 0 &&
    rate.version <= budget.version
  )
}

export function isBudgetValid(budget: Budget): boolean {
  if (!hasValidBudgetPath(budget) || !hasValidInstalledCheckoutRate(budget)) return false
  if (!isNonNegativeSafeInteger(budget.version) || budget.version === 0) return false
  return isValidCapacity(budget)
}

/** Historical allocations always return to their original funding parent. */
export function parentBudgetIdentity(child: BudgetIdentity): BudgetIdentity | undefined {
  const { enterpriseId, organizationId, repositoryId, affiliationVersion } = child
  if (!organizationId) return
  return repositoryId
    ? { enterpriseId, organizationId, affiliationVersion, ownerGeneration: 0 }
    : { enterpriseId, affiliationVersion: 0, ownerGeneration: 0 }
}

export function sameBudgetScope(a: BudgetScope, b: BudgetScope) {
  return (
    a.enterpriseId === b.enterpriseId &&
    a.organizationId === b.organizationId &&
    a.repositoryId === b.repositoryId
  )
}

export function sameBudgetIdentity(a: BudgetIdentity, b: BudgetIdentity) {
  return (
    sameBudgetScope(a, b) &&
    a.affiliationVersion === b.affiliationVersion &&
    a.ownerGeneration === b.ownerGeneration
  )
}

/** A stored row must match the requested allocation and satisfy the capacity invariants. */
export function matchesBudget(
  budget: Budget | undefined,
  target: BudgetIdentity,
): budget is Budget {
  return !!budget && sameBudgetIdentity(budget, target) && isBudgetValid(budget)
}

/** Consume or restore capacity on the original allocation after a confirmed movement. */
export function changeConsumption(budget: Budget, delta: number): Budget | undefined {
  if (!isBudgetValid(budget) || !Number.isSafeInteger(delta) || delta === 0) return
  const next = { ...budget, consumed: budget.consumed + delta, version: budget.version + 1 }
  return isBudgetValid(next) ? next : undefined
}

/** Changing capacity cannot invalidate any outstanding child allocation or expenditure. */
export function resizeBudget(current: Budget, capacity: number): Budget | undefined {
  const next = { ...current, capacity, version: current.version + 1 }
  return isBudgetValid(current) && isBudgetValid(next) ? next : undefined
}

/** Both results must commit together. Consumed child capacity remains charged to the parent. */
export function moveAllocation(parent: Budget, child: Budget, delta: number) {
  const expectedParent = parentBudgetIdentity(child)
  if (
    !expectedParent ||
    !matchesBudget(parent, expectedParent) ||
    !Number.isSafeInteger(delta) ||
    delta === 0 ||
    !isBudgetValid(child) ||
    child.capacity > parent.allocated
  )
    return
  const nextParent = { ...parent, allocated: parent.allocated + delta, version: parent.version + 1 }
  const nextChild = resizeBudget(child, child.capacity + delta)
  if (!isBudgetValid(nextParent) || !nextChild) return
  return { parent: nextParent, child: nextChild }
}

/** The budget revision that installed the rate stays fixed across unrelated budget writes. */
export type CheckoutRate = Readonly<{ points: number; intervalMinutes: number; version: number }>

/** Only a repository allocation can carry a rate. Null restores manual review. */
export function setCheckoutRate(
  current: Budget,
  rate: Omit<CheckoutRate, 'version'> | null,
): Budget | undefined {
  const version = current.version + 1
  if (!current.repositoryId || !current.organizationId || !isBudgetValid(current)) return
  const next = { ...current, version }
  if (rate === null) delete next.checkoutRate
  else {
    const { points, intervalMinutes } = rate
    next.checkoutRate = { points, intervalMinutes, version }
  }
  return isBudgetValid(next) ? next : undefined
}

/** Mutations use the expected versions of the affected funding sources. */
export type BudgetChange =
  | { action: 'create'; amount: number }
  | { action: 'adjust'; amount: number; version: number }
  | (BudgetGeneration & {
      action: 'setCheckoutRate'
      rate: Omit<CheckoutRate, 'version'> | null
      version: number
    })
  | (BudgetGeneration & {
      action: 'allocate' | 'reclaim' | 'recover'
      amount: number
      parentVersion: number
      version: number
    })

/** Plan the whole budget transition after the use case checks current authority, scope and replay.
 * The first grant starts the child at version one. The parent and child must commit together.
 */
export function planBudgetChange(
  identity: BudgetIdentity,
  input: BudgetChange,
  current: Budget | undefined,
  parent: Budget | undefined,
):
  | { status: 'ok'; next: Budget; nextParent?: Budget }
  | { status: 'conflict' }
  | { status: 'invalid' } {
  const { action } = input
  const conflict = { status: 'conflict' } as const
  const invalid = { status: 'invalid' } as const
  if (action !== 'setCheckoutRate' && !isPositivePoints(input.amount)) return invalid
  if (current && !matchesBudget(current, identity)) return conflict
  if (action === 'create' || action === 'adjust') {
    if (identity.organizationId || identity.repositoryId) return invalid
  } else if (
    input.affiliationVersion !== identity.affiliationVersion ||
    input.ownerGeneration !== identity.ownerGeneration
  )
    return conflict
  const initial = {
    ...identity,
    capacity: 0,
    allocated: 0,
    consumed: 0,
    version: 1,
  }
  if (action === 'create') {
    if (current) return conflict
    return { status: 'ok', next: { ...initial, capacity: input.amount } }
  } else if (action === 'setCheckoutRate') {
    if (!current || current.version !== input.version) return conflict
    const updated = setCheckoutRate(current, input.rate)
    if (!updated) return invalid
    return { status: 'ok', next: updated }
  } else if (action === 'adjust') {
    if (!current || current.version !== input.version) return conflict
    const resized = resizeBudget(current, input.amount)
    if (!resized) return conflict
    return { status: 'ok', next: resized }
  } else {
    if (
      !parent ||
      parent.version !== input.parentVersion ||
      (current?.version ?? 0) !== input.version ||
      ((action === 'reclaim' || action === 'recover') && !current)
    )
      return conflict
    const moved = moveAllocation(
      parent,
      current ?? initial,
      action === 'allocate' ? input.amount : -input.amount,
    )
    if (!moved) return conflict
    return {
      status: 'ok',
      next: current ? moved.child : { ...moved.child, version: 1 },
      nextParent: moved.parent,
    }
  }
}
