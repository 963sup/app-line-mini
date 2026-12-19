import type { FinancialTransactionRef } from '../../../contracts/index.ts'
import { financialReceipt } from '../../../contracts/index.ts'
import type { TransactionScope } from '../../../../../../core/transaction/scope.ts'
import type { PointsDependencies } from '../../ports/out/financial/points-dependencies.ts'
import type { PointsChange } from '../../../domain/financial/points/transaction/points-transaction.ts'
import { matchesHolder } from '../../../domain/financial/points/account/points-account.ts'
import {
  isActiveAuthorization,
  matchesDelegation,
  mayChangePoints,
} from '../../../domain/financial/points/authorization/points-authorization.ts'
import { changePoints, changePointsAuthorization, createPointsProgram } from './manage-points.ts'
import { readPoints } from '../../queries/financial/read-points.ts'

type IssuerScope = { enterpriseId?: string; organizationId?: string }
type HolderScope = IssuerScope & { userId: string }

/** Named business intents, independent of the RPC validation library. */
export type PointsOperation =
  | { action: 'list' }
  | (HolderScope & { action: 'read'; balanceOnly?: boolean; beforeVersion?: number })
  | (IssuerScope & { action: 'create'; name: string })
  | {
      action: 'authorize'
      enterpriseId: string
      organizationId: string
      enabled: boolean
      expectedVersion: number
    }
  | (HolderScope & PointsChange)

/** Resolve Points policy and run the ledger use case in one retry-safe, technology-neutral boundary. */
export function operatePoints(
  subject: string,
  input: PointsOperation,
  dependencies: PointsDependencies,
  now: number,
) {
  return dependencies.unitOfWork.run((scope) =>
    operatePointsInScope(subject, input, dependencies, now, scope),
  )
}

/** Trusted Finance composition only; the caller must own all budget and intent checks in this scope. */
export async function executeFinancialPoints(
  subject: string,
  input: HolderScope &
    (
      | Extract<PointsChange, { action: 'reverse' }>
      | { action: 'grant'; requestId: string; amount: number; reason: string }
    ),
  dependencies: PointsDependencies,
  now: number,
  scope: TransactionScope,
  financeIntentId: string,
) {
  if (
    !input.enterpriseId ||
    !financeIntentId ||
    !(await dependencies.requiresBudget(scope, input.enterpriseId))
  )
    return { status: 'forbidden' } as const
  const result = await operatePointsInScope(
    subject,
    input,
    dependencies,
    now,
    scope,
    financeIntentId,
  )
  if (result.status !== 'ok') return result
  if ('transaction' in result && result.transaction)
    return { status: 'ok' as const, transactionId: result.transaction.id }
  if ('receipt' in result) return { status: 'ok' as const, transactionId: result.receipt.id }
  return { status: 'conflict' } as const
}

async function operatePointsInScope(
  subject: string,
  input: PointsOperation,
  dependencies: PointsDependencies,
  now: number,
  scope: TransactionScope,
  financeIntentId?: string,
) {
  if (!(await dependencies.userExists(scope, subject))) return { status: 'forbidden' } as const
  const currentMemberships = new Map<string, ReturnType<PointsDependencies['memberships']>>()
  const memberships = (uid: string) => {
    const previous = currentMemberships.get(uid)
    if (previous) return previous
    const current = dependencies.memberships(scope, uid)
    currentMemberships.set(uid, current)
    return current
  }
  if (input.action === 'list') {
    const roster = await memberships(subject)
    const wallets = await dependencies.listWallets(scope, subject)
    const enterpriseIds = new Set<string>()
    for (const member of roster) {
      if (member.id.startsWith('enterprise:')) enterpriseIds.add(member.id)
      if (member.id.startsWith('organization:') && member.enterpriseId)
        enterpriseIds.add(member.enterpriseId)
    }
    for (const wallet of wallets) if (wallet.enterpriseId) enterpriseIds.add(wallet.enterpriseId)
    const legacyOrganizationIds = wallets.flatMap((wallet) =>
      wallet.organizationId && roster.some(({ id }) => id === wallet.organizationId)
        ? [wallet.organizationId]
        : [],
    )
    return {
      status: 'ok',
      enterpriseIds: [...enterpriseIds].sort(),
      legacyOrganizationIds: [...new Set(legacyOrganizationIds)].sort(),
    } as const
  }
  if (
    input.action === 'read' &&
    input.balanceOnly &&
    (input.userId !== subject ||
      !input.enterpriseId ||
      input.organizationId ||
      input.beforeVersion !== undefined)
  )
    return { status: 'forbidden' } as const
  const legacy = !input.enterpriseId
  const issuerId = input.enterpriseId ?? input.organizationId
  if (!issuerId || issuerId === subject || (legacy && input.action !== 'read'))
    return { status: 'forbidden' } as const
  const userId = input.action === 'create' || input.action === 'authorize' ? subject : input.userId
  if (userId !== subject && !(await dependencies.userExists(scope, userId)))
    return { status: 'forbidden' } as const
  const issuer = await dependencies.ownership(scope, issuerId)
  const store = dependencies.store(scope, issuerId)
  if (legacy) {
    const member = dependencies.isMember(subject, issuer)
    const canReadHistory = !!issuer && dependencies.mayManage(subject, issuer)
    const result = await readPoints(
      userId,
      {
        actorId: subject,
        issuerId,
        legacy: true,
        member,
        targetMember: dependencies.isMember(userId, issuer),
        canManage: false,
        canGrant: false,
        canReadHistory,
      },
      store,
      input.action === 'read' ? input.beforeVersion : undefined,
    )
    return result.status === 'ok'
      ? {
          ...result,
          legacy: true,
          budgetGoverned: false,
          members: canReadHistory ? [...issuer.members] : [],
          organizations: [],
          delegation: null,
        }
      : result
  }
  const canManage = !!issuer && dependencies.mayManage(subject, issuer)
  const sourceOrganizationId = input.organizationId
  const organization = sourceOrganizationId
    ? await dependencies.ownership(scope, sourceOrganizationId)
    : undefined
  if (sourceOrganizationId && (!issuer || organization?.enterpriseId !== issuerId))
    return { status: 'forbidden' } as const
  const affiliationVersion = organization?.enterpriseAffiliationVersion ?? 0
  const delegation = sourceOrganizationId
    ? await store.readAuthorization(sourceOrganizationId)
    : undefined
  if (
    sourceOrganizationId &&
    delegation &&
    !matchesDelegation(delegation, issuerId, sourceOrganizationId)
  )
    return { status: 'conflict' } as const
  const delegated =
    !!sourceOrganizationId &&
    !!organization &&
    isActiveAuthorization(delegation, issuerId, sourceOrganizationId, affiliationVersion)
  const canGrant = delegated && dependencies.mayManage(subject, organization)
  if (
    input.action !== 'read' &&
    input.action !== 'create' &&
    input.action !== 'authorize' &&
    !mayChangePoints(input.action, { canManage, canGrant })
  )
    return { status: 'forbidden' } as const
  // Direct membership or current affiliation can qualify a holder. An explicit source additionally limits writes to that roster.
  const qualified = async (uid: string) =>
    !!issuer &&
    (dependencies.isMember(uid, issuer) ||
      (await memberships(uid)).some(
        (member) => member.id.startsWith('organization:') && member.enterpriseId === issuerId,
      ))
  const targetMember =
    input.action === 'create' || input.action === 'authorize'
      ? false
      : input.action === 'read'
        ? userId === subject || canManage
          ? await qualified(userId)
          : dependencies.isMember(userId, organization)
        : sourceOrganizationId
          ? dependencies.isMember(userId, organization)
          : await qualified(userId)
  const access = {
    actorId: subject,
    issuerId,
    sourceOrganizationId,
    affiliationVersion,
    legacy: false,
    targetMember,
    canManage,
    canGrant,
    canReadHistory: false,
  }
  if (input.action === 'create') return createPointsProgram(input.name, access, store, now)
  if (input.action === 'authorize')
    return changePointsAuthorization(input.enabled, input.expectedVersion, access, store, now)
  if (input.action === 'read') {
    const result = await readPoints(userId, access, store, input.beforeVersion, input.balanceOnly)
    if (result.status !== 'ok') return result
    if (input.balanceOnly)
      return {
        status: 'ok',
        balance: result.program && result.account ? result.account.balance : null,
      } as const
    const organizations = canManage
      ? await dependencies.organizations(scope, issuerId)
      : (await memberships(subject))
          .filter((member) => member.enterpriseId === issuerId)
          .map(({ id }) => id)
    return {
      ...result,
      legacy: false,
      budgetGoverned: await dependencies.requiresBudget(scope, issuerId),
      members: canManage || canGrant ? [...(organization?.members ?? issuer?.members ?? [])] : [],
      organizations,
      delegation:
        sourceOrganizationId &&
        (canManage || canGrant || dependencies.isMember(subject, organization))
          ? { enabled: delegated, version: delegation?.version ?? 0 }
          : null,
    }
  }
  // Only executeFinancialPoints can supply this intent, after checking this issuer in this attempt.
  const requiresBudget =
    input.action === 'grant' &&
    (financeIntentId !== undefined || (await dependencies.requiresBudget(scope, issuerId)))
  return changePoints(userId, input, access, store, now, financeIntentId, requiresBudget)
}

/** Verify only a named Finance receipt, not a holder's unrelated ledger or balance. */
export async function readFinancialPointsReceipt(
  scope: TransactionScope,
  subject: string,
  target: FinancialTransactionRef,
  deps: PointsDependencies,
) {
  if (!(await deps.userExists(scope, subject))) return
  const issuer = await deps.ownership(scope, target.enterpriseId)
  if (!issuer && subject !== target.userId) return
  const store = deps.store(scope, target.enterpriseId)
  const organization = target.organizationId
    ? await deps.ownership(scope, target.organizationId)
    : undefined
  if (
    subject !== target.userId &&
    target.organizationId &&
    organization?.enterpriseId !== target.enterpriseId
  )
    return
  const delegation = target.organizationId
    ? await store.readAuthorization(target.organizationId)
    : undefined
  const delegated =
    !!target.organizationId &&
    !!organization &&
    deps.mayManage(subject, organization) &&
    deps.isMember(target.userId, organization) &&
    isActiveAuthorization(
      delegation,
      target.enterpriseId,
      target.organizationId,
      organization.enterpriseAffiliationVersion ?? 0,
    )
  if (subject !== target.userId && !(issuer && deps.mayManage(subject, issuer)) && !delegated)
    return
  const row = await store.readTransaction(target.transactionId)
  if (!row || !matchesHolder(row, target.enterpriseId, target.userId)) return
  return financialReceipt(target, row)
}
