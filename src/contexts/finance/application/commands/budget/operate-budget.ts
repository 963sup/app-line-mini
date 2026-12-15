import {
  availableBudget,
  isBudgetValid,
  moveAllocation,
  parentBudgetScope,
  resizeBudget,
  sameBudgetScope,
  setCheckoutRate,
} from '../../../domain/budget/budget.ts'
import type { Budget, BudgetScope, CheckoutRate } from '../../../domain/budget/budget.ts'
import type {
  BudgetDependencies,
  BudgetReceipt,
} from '../../ports/out/budget/budget-dependencies.ts'

export type BudgetOperation = BudgetScope &
  (
    | { action: 'read'; rateHistory?: boolean }
    | {
        action: 'setCheckoutRate'
        rate: Omit<CheckoutRate, 'version'> | null
        affiliationVersion: number
        ownerGeneration: number
        version: number
        requestId: string
      }
    | { action: 'list'; affiliationVersion?: number; after?: string }
    | { action: 'readHistorical'; affiliationVersion: number; ownerGeneration: number }
    | {
        action: 'recover'
        affiliationVersion: number
        ownerGeneration: number
        amount: number
        parentVersion: number
        version: number
        requestId: string
      }
    | { action: 'create'; amount: number; requestId: string }
    | { action: 'adjust'; amount: number; version: number; requestId: string }
    | {
        action: 'allocate' | 'reclaim'
        affiliationVersion: number
        ownerGeneration: number
        amount: number
        parentVersion: number
        version: number
        requestId: string
      }
  )

// Parent allocation views grant no access to the child repository's financial policy.
function capacityOnly(budget: Budget) {
  const copy = { ...budget }
  delete copy.checkoutRate
  return copy
}

/** Resolve source authority before reading even an idempotency receipt; all mutations join one transaction. */
export function operateBudget(
  actor: string,
  input: BudgetOperation,
  deps: BudgetDependencies,
  now: number,
) {
  return deps.unitOfWork.run(async (tx) => {
    const forbidden = { status: 'forbidden' } as const
    const conflict = { status: 'conflict' } as const
    const notFound = { status: 'not-found' } as const
    const invalid = { status: 'invalid' } as const
    const { enterpriseId, organizationId, repositoryId, action } = input
    if (
      (action === 'setCheckoutRate' && !repositoryId) ||
      !enterpriseId.startsWith('enterprise:') ||
      (organizationId && !organizationId.startsWith('organization:')) ||
      (repositoryId && !organizationId)
    )
      return invalid
    const target: BudgetScope = {
      enterpriseId,
      ...(organizationId && { organizationId }),
      ...(repositoryId && { repositoryId }),
    }
    if (
      ((action === 'create' || action === 'adjust') && organizationId) ||
      ((action === 'allocate' || action === 'reclaim') && !organizationId)
    )
      return invalid
    if (!(await deps.userExists(tx, actor))) return forbidden
    const enterprise = await deps.ownership(tx, enterpriseId)
    if (!enterprise) return forbidden
    const enterpriseOwner = deps.mayManage(actor, enterprise)
    const organization = organizationId ? await deps.ownership(tx, organizationId) : undefined
    // A funding parent may discover its own historical allocations, never the destination's unrelated data.
    if (action === 'list') {
      if (
        repositoryId ||
        (!organizationId &&
          input.affiliationVersion !== undefined &&
          input.affiliationVersion !== 0)
      )
        return invalid
      const generation = organizationId
        ? (input.affiliationVersion ?? organization?.enterpriseAffiliationVersion ?? 0)
        : 0
      if (!Number.isSafeInteger(generation) || generation < 0) return invalid
      const active =
        organization?.enterpriseId === enterpriseId &&
        (organization.enterpriseAffiliationVersion ?? 0) === generation
      if (organizationId && active ? !deps.mayManage(actor, organization) : !enterpriseOwner)
        return forbidden
      const store = deps.store(tx)
      const parent = await store.read(target, generation)
      if (!parent || !sameBudgetScope(parent, target) || !isBudgetValid(parent)) return notFound
      const page = await store.listChildren(target, generation, input.after)
      const records = page.records
        .filter((child) => {
          const source = parentBudgetScope(child)
          return (
            !!source &&
            sameBudgetScope(source, target) &&
            (!organizationId || child.affiliationVersion === generation) &&
            isBudgetValid(child)
          )
        })
        .map((budget) => ({ budget: capacityOnly(budget), available: availableBudget(budget) }))
      return {
        status: 'ok' as const,
        records,
        nextCursor: page.nextCursor,
        parentVersion: parent.version,
      }
    }
    const historical = action === 'readHistorical' || action === 'recover'
    if (!historical && organizationId && organization?.enterpriseId !== enterpriseId)
      return forbidden
    if (historical && !organizationId) return invalid
    const organizationOwner = !!organization && deps.mayManage(actor, organization)
    const historicalParent =
      repositoryId &&
      organization?.enterpriseId === enterpriseId &&
      (organization.enterpriseAffiliationVersion ?? 0) ===
        (historical ? input.affiliationVersion : -1)
        ? organizationOwner
        : enterpriseOwner
    if (
      historical
        ? !historicalParent
        : repositoryId
          ? !organizationOwner
          : action === 'read' && organizationId
            ? !enterpriseOwner && !organizationOwner
            : !enterpriseOwner
    )
      return forbidden
    const repository = repositoryId
      ? historical
        ? await deps.repositoryState(tx, repositoryId)
        : await deps.repository(tx, repositoryId, actor)
      : undefined
    if (
      !historical &&
      repositoryId &&
      (!repository ||
        repository.ownerId !== organizationId ||
        (action !== 'read' && repository.archived))
    )
      return forbidden
    const affiliationVersion = historical
      ? input.affiliationVersion
      : (organization?.enterpriseAffiliationVersion ?? 0)
    const ownerGeneration = historical ? input.ownerGeneration : (repository?.ownerGeneration ?? 0)
    if (
      historical &&
      (!Number.isSafeInteger(affiliationVersion) ||
        affiliationVersion < 0 ||
        !Number.isSafeInteger(ownerGeneration) ||
        ownerGeneration < 0 ||
        (!repositoryId && ownerGeneration !== 0))
    )
      return invalid
    const frozen =
      organization?.enterpriseId !== enterpriseId ||
      (organization.enterpriseAffiliationVersion ?? 0) !== affiliationVersion ||
      (!!repositoryId &&
        (!repository ||
          repository.ownerId !== organizationId ||
          repository.ownerGeneration !== ownerGeneration ||
          repository.archived))
    if (action === 'recover' && !frozen) return conflict
    if (
      (action === 'allocate' || action === 'reclaim' || action === 'setCheckoutRate') &&
      (input.affiliationVersion !== affiliationVersion || input.ownerGeneration !== ownerGeneration)
    )
      return conflict
    const store = deps.store(tx)
    const current = await store.read(target, affiliationVersion, ownerGeneration)
    if (
      current &&
      (!sameBudgetScope(current, target) ||
        !isBudgetValid(current) ||
        current.affiliationVersion !== affiliationVersion ||
        current.ownerGeneration !== ownerGeneration)
    )
      return conflict
    if (action === 'read' || action === 'readHistorical')
      return current
        ? {
            status: 'ok' as const,
            budget: capacityOnly(current),
            ...(action === 'read' &&
              current.checkoutRate && { checkoutRate: current.checkoutRate }),
            ...(action === 'read' &&
              input.rateHistory &&
              repositoryId && { rateChanges: await store.recentRates(current) }),
            available: availableBudget(current),
          }
        : action === 'read'
          ? { status: 'not-found' as const, affiliationVersion, ownerGeneration }
          : notFound
    if (action !== 'setCheckoutRate' && (!Number.isSafeInteger(input.amount) || input.amount <= 0))
      return invalid
    const parentScope = action === 'setCheckoutRate' ? undefined : parentBudgetScope(target)
    const parent = parentScope
      ? await store.read(parentScope, repositoryId ? affiliationVersion : 0)
      : undefined
    if (
      parentScope &&
      (!parent ||
        !sameBudgetScope(parent, parentScope) ||
        !isBudgetValid(parent) ||
        (organizationId && repositoryId && parent.affiliationVersion !== affiliationVersion))
    )
      return conflict
    // Stable ordered intent fields avoid relying on object insertion order or free-text reasons.
    const intent = JSON.stringify([
      enterpriseId,
      organizationId ?? null,
      repositoryId ?? null,
      affiliationVersion,
      ownerGeneration,
      action,
      action === 'setCheckoutRate'
        ? input.rate === null
          ? null
          : [input.rate.points, input.rate.intervalMinutes]
        : input.amount,
      'version' in input ? input.version : null,
      'parentVersion' in input ? input.parentVersion : null,
    ])
    const prior = await store.readReceipt(enterpriseId, input.requestId)
    const output = (receipt: BudgetReceipt) => ({
      status: 'ok' as const,
      receipt: {
        requestId: receipt.requestId,
        budgetVersion: receipt.budgetVersion,
        ...(receipt.parentVersion !== undefined && { parentVersion: receipt.parentVersion }),
      },
    })
    if (prior) return prior.actorId === actor && prior.intent === intent ? output(prior) : conflict
    let next: Budget
    let nextParent: Budget | undefined
    const initial = {
      ...target,
      affiliationVersion,
      ownerGeneration,
      capacity: 0,
      allocated: 0,
      consumed: 0,
      version: 1,
    }
    if (action === 'create') {
      if (current) return conflict
      next = { ...initial, capacity: input.amount }
    } else if (action === 'setCheckoutRate') {
      if (!current || current.version !== input.version) return conflict
      const updated = setCheckoutRate(current, input.rate)
      if (!updated) return invalid
      next = updated
    } else if (action === 'adjust') {
      if (!current || current.version !== input.version) return conflict
      const resized = resizeBudget(current, input.amount)
      if (!resized) return conflict
      next = resized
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
      next = current ? moved.child : { ...moved.child, version: 1 }
      nextParent = moved.parent
    }
    const receipt = {
      requestId: input.requestId,
      actorId: actor,
      intent,
      budgetVersion: next.version,
      ...(action === 'setCheckoutRate' && {
        rateChange: {
          ...target,
          affiliationVersion,
          ownerGeneration,
          changedAt: now,
          rate: input.rate,
        },
      }),
      ...(nextParent && { parentVersion: nextParent.version }),
    }
    // All dependent reads are complete. A persistence failure aborts every staged write.
    if (nextParent) await store.save(nextParent)
    await store.save(next)
    await store.createReceipt(enterpriseId, receipt)
    return output(receipt)
  })
}
