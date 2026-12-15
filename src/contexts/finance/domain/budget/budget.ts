/** An allocation identifies a resource path, not a Points account. */
export type BudgetScope = {
  enterpriseId: string
  organizationId?: string
  repositoryId?: string
}

/** Capacity includes all outstanding child allocations, even those already consumed by children. */
export type Budget = BudgetScope & {
  affiliationVersion: number
  ownerGeneration: number
  checkoutRate?: CheckoutRate
  capacity: number
  allocated: number
  consumed: number
  version: number
}

export function availableBudget(budget: Budget): number {
  return budget.capacity - budget.allocated - budget.consumed
}

function valid(value: number) {
  return Number.isSafeInteger(value) && value >= 0
}

function validRate(rate: Omit<CheckoutRate, 'version'>) {
  return (
    valid(rate.points) && rate.points > 0 && valid(rate.intervalMinutes) && rate.intervalMinutes > 0
  )
}

export function isBudgetValid(budget: Budget): boolean {
  const { checkoutRate: rate } = budget as { checkoutRate?: CheckoutRate | null }
  return (
    (rate === undefined ||
      (!!budget.organizationId &&
        !!budget.repositoryId &&
        !!rate &&
        validRate(rate) &&
        valid(rate.version) &&
        rate.version > 0 &&
        rate.version <= budget.version)) &&
    valid(budget.capacity) &&
    valid(budget.allocated) &&
    valid(budget.consumed) &&
    valid(budget.version) &&
    budget.version > 0 &&
    valid(budget.affiliationVersion) &&
    valid(budget.ownerGeneration) &&
    budget.allocated <= budget.capacity &&
    budget.consumed <= budget.capacity - budget.allocated
  )
}

export function parentBudgetScope(scope: BudgetScope): BudgetScope | undefined {
  if (scope.repositoryId && scope.organizationId)
    return { enterpriseId: scope.enterpriseId, organizationId: scope.organizationId }
  if (scope.organizationId) return { enterpriseId: scope.enterpriseId }
}

export function sameBudgetScope(a: BudgetScope, b: BudgetScope) {
  return (
    a.enterpriseId === b.enterpriseId &&
    a.organizationId === b.organizationId &&
    a.repositoryId === b.repositoryId
  )
}

/** Changing the root ceiling cannot invalidate any outstanding child allocation or expenditure. */
export function resizeBudget(current: Budget, capacity: number): Budget | undefined {
  const next = { ...current, capacity, version: current.version + 1 }
  return isBudgetValid(current) && isBudgetValid(next) ? next : undefined
}

/** Both results must commit together. Consumed child capacity remains charged to the parent. */
export function moveAllocation(parent: Budget, child: Budget, delta: number) {
  const expectedParent = parentBudgetScope(child)
  if (
    !expectedParent ||
    !sameBudgetScope(parent, expectedParent) ||
    (parent.organizationId && parent.affiliationVersion !== child.affiliationVersion) ||
    !Number.isSafeInteger(delta) ||
    delta === 0 ||
    !isBudgetValid(parent) ||
    !isBudgetValid(child)
  )
    return
  const nextParent = { ...parent, allocated: parent.allocated + delta, version: parent.version + 1 }
  const nextChild = resizeBudget(child, child.capacity + delta)
  if (!isBudgetValid(nextParent) || !nextChild) return
  return { parent: nextParent, child: nextChild }
}

/** The budget revision that installed the rate stays fixed across unrelated budget writes. */
export type CheckoutRate = { points: number; intervalMinutes: number; version: number }

/** Only a repository allocation can carry a rate. Null restores manual review. */
export function setCheckoutRate(
  current: Budget,
  rate: Omit<CheckoutRate, 'version'> | null,
): Budget | undefined {
  const version = current.version + 1
  if (!current.repositoryId || !current.organizationId || !Number.isSafeInteger(version)) return
  const next = { ...current, version }
  if (rate === null) delete next.checkoutRate
  else {
    const { points, intervalMinutes } = rate
    next.checkoutRate = { points, intervalMinutes, version }
  }
  return isBudgetValid(next) ? next : undefined
}
