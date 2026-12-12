import {
  availableBudget,
  isBudgetValid,
  moveAllocation,
  parentBudgetScope,
  resizeBudget,
  sameBudgetScope,
  type Budget,
  type BudgetScope,
} from '../../../domain/budget/budget.ts'
import type {
  BudgetDependencies,
  BudgetReceipt,
} from '../../ports/out/budget/budget-dependencies.ts'

export type BudgetOperation = BudgetScope &
  (
    | { action: 'read' }
    | { action: 'create'; amount: number; requestId: string }
    | { action: 'adjust'; amount: number; version: number; requestId: string }
    | {
        action: 'allocate' | 'reclaim'
        amount: number
        parentVersion: number
        version: number
        requestId: string
      }
  )

/** Resolve source authority before reading even an idempotency receipt; all mutations join one transaction. */
export function operateBudget(actor: string, input: BudgetOperation, deps: BudgetDependencies) {
  return deps.unitOfWork.run(async (tx) => {
    const forbidden = { status: 'forbidden' } as const
    const conflict = { status: 'conflict' } as const
    const notFound = { status: 'not-found' } as const
    const invalid = { status: 'invalid' } as const
    const { enterpriseId, organizationId, repositoryId, action } = input
    if (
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
    if (organizationId && organization?.enterpriseId !== enterpriseId) return forbidden
    const organizationOwner = !!organization && deps.mayManage(actor, organization)
    if (
      repositoryId
        ? !organizationOwner
        : action === 'read' && organizationId
          ? !enterpriseOwner && !organizationOwner
          : !enterpriseOwner
    )
      return forbidden
    const repository = repositoryId ? await deps.repository(tx, repositoryId, actor) : undefined
    if (
      repositoryId &&
      (!repository ||
        repository.ownerId !== organizationId ||
        (action !== 'read' && repository.archived))
    )
      return forbidden
    const affiliationVersion = organization?.enterpriseAffiliationVersion ?? 0
    const ownerGeneration = repository?.ownerGeneration ?? 0
    const store = deps.store(tx)
    const current = await store.read(target)
    if (
      current &&
      (!sameBudgetScope(current, target) ||
        !isBudgetValid(current) ||
        current.affiliationVersion !== affiliationVersion ||
        current.ownerGeneration !== ownerGeneration)
    )
      return conflict
    if (action === 'read')
      return current
        ? { status: 'ok' as const, budget: current, available: availableBudget(current) }
        : notFound
    if (!Number.isSafeInteger(input.amount) || input.amount <= 0) return invalid
    const parentScope = parentBudgetScope(target)
    const parent = parentScope ? await store.read(parentScope) : undefined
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
      input.amount,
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
        (action === 'reclaim' && !current)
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
      ...(nextParent && { parentVersion: nextParent.version }),
    }
    // All dependent reads are complete. A persistence failure aborts every staged write.
    if (nextParent) await store.save(nextParent)
    await store.save(next)
    await store.createReceipt(enterpriseId, receipt)
    return output(receipt)
  })
}
