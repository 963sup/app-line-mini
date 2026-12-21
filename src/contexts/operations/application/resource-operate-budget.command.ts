import {
  capacitySummary,
  isBudgetValid,
  isPositivePoints,
  matchesBudget,
  parentBudgetIdentity,
  sameBudgetIdentity,
} from '../contracts/resource-public.api.ts'
import type { BudgetGeneration, BudgetScope } from '../contracts/resource-public.api.ts'
import { planBudgetChange } from '../domain/resource-financial-budget.aggregate.ts'
import type { BudgetChange } from '../domain/resource-financial-budget.aggregate.ts'
import type {
  BudgetDependencies,
  BudgetReceipt,
} from '../ports/outbound/resource-budget-dependencies.out-port.ts'

type BudgetOperation = BudgetScope &
  (
    | { action: 'read'; rateHistory?: boolean }
    | { action: 'list'; affiliationVersion?: number; after?: string }
    | (BudgetGeneration & { action: 'readHistorical' })
    | (BudgetChange & { requestId: string })
  )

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
      const identity = { ...target, affiliationVersion: generation, ownerGeneration: 0 }
      const parent = await store.read(identity)
      if (!matchesBudget(parent, identity)) return notFound
      const page = await store.listChildren(identity, input.after)
      const records = page.records
        .filter((child) => {
          const source = parentBudgetIdentity(child)
          return !!source && sameBudgetIdentity(source, identity) && isBudgetValid(child)
        })
        .map(capacitySummary)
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
    const ownerGeneration = historical
      ? input.ownerGeneration
      : repository
        ? repository.ownerGeneration
        : 0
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
    const identity = { ...target, affiliationVersion, ownerGeneration }
    const current = await store.read(identity)
    if (current && !matchesBudget(current, identity)) return conflict
    if (action === 'read' || action === 'readHistorical')
      return current
        ? {
            status: 'ok' as const,
            ...capacitySummary(current),
            ...(action === 'read' &&
              current.checkoutRate && { checkoutRate: current.checkoutRate }),
            ...(action === 'read' &&
              input.rateHistory &&
              repositoryId && { rateChanges: await store.recentRates(current) }),
          }
        : action === 'read'
          ? { status: 'not-found' as const, affiliationVersion, ownerGeneration }
          : notFound
    if (action !== 'setCheckoutRate' && !isPositivePoints(input.amount)) return invalid
    const parentIdentity = action === 'setCheckoutRate' ? undefined : parentBudgetIdentity(identity)
    const parent = parentIdentity ? await store.read(parentIdentity) : undefined
    if (parentIdentity && !matchesBudget(parent, parentIdentity)) return conflict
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
    if (prior)
      return prior.requestId === input.requestId &&
        prior.actorId === actor &&
        prior.intent === intent
        ? output(prior)
        : conflict
    const change = planBudgetChange(identity, input, current, parent)
    if (change.status !== 'ok') return change
    const { next, nextParent } = change
    const receipt = {
      requestId: input.requestId,
      actorId: actor,
      intent,
      budgetVersion: next.version,
      ...(action === 'setCheckoutRate' && {
        rateChange: {
          ...identity,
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
