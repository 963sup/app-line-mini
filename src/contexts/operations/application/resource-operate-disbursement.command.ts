import {
  changeConsumption,
  isPositivePoints,
  matchesBudget,
  matchesGrant,
  matchesReversal,
  planDisbursementReversal,
  planDisbursementReview,
  planDisbursementWithdrawal,
  sameBudgetIdentity,
  sameBudgetScope,
  validDisbursementReason,
} from '../contracts/resource-public.api.ts'
import type {
  BudgetGeneration,
  BudgetScope,
  Disbursement,
  FixedEvidence,
} from '../contracts/resource-public.api.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import type { DisbursementDependencies } from '../ports/outbound/resource-disbursement-dependencies.out-port.ts'

export type DisbursementOperation =
  | {
      action: 'history'
      after?: string
      checkoutIds?: Array<string>
      includeSuggestion?: boolean
      recentDecisions?: boolean
    }
  | (BudgetScope &
      (
        | (BudgetGeneration & {
            id: string
            amount: number
            reason: string
          } & (
              | { action: 'submit'; evidence: FixedEvidence }
              | { action: 'grant'; beneficiaryId: string }
            ))
        | { action: 'read'; id: string }
        | { action: 'reconcile'; id: string }
        | { action: 'list'; after?: string; pendingOnly?: boolean; summary?: boolean }
        | { action: 'recipients'; after?: string }
        | { action: 'approve'; id: string; version: number; amount?: number }
        | { action: 'reject'; id: string; version: number }
        | { action: 'withdraw'; id: string; version: number }
        | { action: 'reverse'; id: string; version: number; reason: string }
      ))

/** Financial intent, authority and consumption are verified before the source Points operation writes. */
export function operateDisbursement(
  actor: string,
  input: DisbursementOperation,
  deps: DisbursementDependencies,
  now: number,
) {
  return deps.unitOfWork.run(async (scope) => {
    const forbidden = { status: 'forbidden' } as const
    const conflict = { status: 'conflict' } as const
    const invalid = { status: 'invalid' } as const
    const missing = { status: 'not-found' } as const
    if (!(await deps.userExists(scope, actor))) return forbidden
    const store = deps.disbursements(scope)
    if (input.action === 'history') {
      const { checkoutIds, recentDecisions, after } = input
      if (
        (input.includeSuggestion && !checkoutIds) ||
        (after && (checkoutIds || recentDecisions)) ||
        (checkoutIds && (recentDecisions || !checkoutIds.length || checkoutIds.length > 50))
      )
        return invalid
      const page =
        checkoutIds || recentDecisions
          ? {
              records: await store.ownCheckouts(
                actor,
                checkoutIds ? [...new Set(checkoutIds)] : undefined,
              ),
              nextCursor: null,
            }
          : await store.listOwn(actor, after)
      return {
        status: 'ok' as const,
        records: page.records
          .filter(
            (row) =>
              row.beneficiaryId === actor &&
              (!checkoutIds || (row.kind === 'checkout' && checkoutIds.includes(row.id))) &&
              (!recentDecisions ||
                (row.kind === 'checkout' &&
                  row.decidedAt !== undefined &&
                  ['executed', 'rejected', 'reversed'].includes(row.state))),
          )
          .map((row) => ({
            enterpriseId: row.enterpriseId,
            organizationId: row.organizationId,
            repositoryId: row.repositoryId,
            id: row.id,
            affiliationVersion: row.affiliationVersion,
            ownerGeneration: row.ownerGeneration,
            kind: row.kind,
            beneficiaryId: row.beneficiaryId,
            ...(input.includeSuggestion &&
            row.kind === 'checkout' &&
            row.state === 'pending' &&
            row.estimate
              ? { suggestedPoints: row.estimate.suggestedPoints }
              : {}),
            amount: row.amount,
            reason: row.reason,
            state: row.state,
            version: row.version,
            submittedAt: row.submittedAt,
            decidedAt: row.decidedAt,
            transactionId: row.transactionId,
            reversalId: row.reversalId,
            reversedAt: row.reversedAt,
          })),
        nextCursor: page.nextCursor,
      }
    }
    const { enterpriseId, organizationId, repositoryId, action } = input
    if (
      !enterpriseId.startsWith('enterprise:') ||
      (organizationId && !organizationId.startsWith('organization:')) ||
      (repositoryId && !organizationId) ||
      (action === 'submit' && !repositoryId)
    )
      return invalid
    // The original claimant may close an unpaid intent without gaining current resource authority.
    if (action === 'withdraw') {
      const current = await store.read(enterpriseId, input.id)
      if (!current || current.id !== input.id || !sameBudgetScope(current, input)) return forbidden
      const decision = planDisbursementWithdrawal(current, actor, input.version, now)
      if (decision.status === 'replay') return { status: 'ok' as const, record: decision.record }
      if (decision.status !== 'ready') return { status: decision.status }
      const record = decision.record
      await store.save(record)
      return { status: 'ok' as const, record }
    }
    // Own receipts remain verifiable after a resource moves; no other scope data is disclosed.
    if (action === 'reconcile') {
      const own = await store.read(enterpriseId, input.id)
      if (own?.id === input.id && own.beneficiaryId === actor && sameBudgetScope(own, input))
        return reconcileReceipt(own, actor, scope, deps)
    }
    const enterprise = await deps.ownership(scope, enterpriseId)
    if (!enterprise) return forbidden
    const enterpriseOwner = deps.mayManage(actor, enterprise)
    const organization = organizationId ? await deps.ownership(scope, organizationId) : undefined
    if (organizationId && organization?.enterpriseId !== enterpriseId) return forbidden
    const manager = organization ? deps.mayManage(actor, organization) : enterpriseOwner
    if (!manager && !deps.isMember(actor, organization ?? enterprise)) return forbidden
    const repository = repositoryId ? await deps.repository(scope, repositoryId, actor) : undefined
    if (repositoryId && (!repository || repository.ownerId !== organizationId)) return forbidden
    const target = {
      enterpriseId,
      ...(organizationId && { organizationId }),
      ...(repositoryId && { repositoryId }),
    }
    const affiliationVersion = organization?.enterpriseAffiliationVersion ?? 0
    const ownerGeneration = repository ? repository.ownerGeneration : 0
    if (
      (action === 'grant' || action === 'submit') &&
      (input.affiliationVersion !== affiliationVersion || input.ownerGeneration !== ownerGeneration)
    )
      return conflict
    const identity = { ...target, affiliationVersion, ownerGeneration }
    const canReadDisbursement = (record: Disbursement) =>
      sameBudgetIdentity(record, identity) && (manager || record.beneficiaryId === actor)
    if (action === 'recipients') {
      if (!manager || repository?.archived) return forbidden
      const ids = [...new Set((organization ?? enterprise).members)]
        .sort()
        .filter((id) => !input.after || id > input.after)
        .slice(0, 31)
      const page = ids.slice(0, 30)
      const labels = await deps.memberLabels(scope, page)
      return {
        status: 'ok' as const,
        affiliationVersion,
        ownerGeneration,
        recipients: page.map((id) => ({ id, name: labels.get(id)?.displayName ?? id })),
        nextCursor: ids.length > 30 ? page[29] : null,
      }
    }
    if (action === 'list' && input.pendingOnly) {
      if (!organizationId || input.summary) return invalid
      if (!manager) return forbidden
      const page = await store.pending(
        enterpriseId,
        organizationId,
        affiliationVersion,
        repositoryId,
        input.after,
      )
      const records: Array<Disbursement> = []
      const sources = new Map<string, typeof repository>()
      if (repositoryId) sources.set(repositoryId, repository)
      for (const row of page.records) {
        const id = row.repositoryId
        if (
          !id ||
          (repositoryId && id !== repositoryId) ||
          row.enterpriseId !== enterpriseId ||
          row.organizationId !== organizationId ||
          row.affiliationVersion !== affiliationVersion ||
          row.state !== 'pending' ||
          row.beneficiaryId === actor ||
          row.submittedBy === actor ||
          (row.kind !== 'claim' && row.kind !== 'checkout')
        )
          continue
        if (!sources.has(id)) sources.set(id, await deps.repository(scope, id, actor))
        const source = sources.get(id)
        if (source?.ownerId === organizationId && source.ownerGeneration === row.ownerGeneration)
          records.push(row)
      }
      return {
        status: 'ok' as const,
        affiliationVersion,
        ownerGeneration,
        records,
        nextCursor: page.nextCursor,
      }
    }
    if (action === 'list') {
      const page = await store.list(identity, manager ? undefined : actor, input.after)
      return {
        status: 'ok' as const,
        affiliationVersion,
        ownerGeneration,
        records: page.records.filter(canReadDisbursement),
        ...(input.summary &&
          manager &&
          repositoryId && {
            checkoutSummary: await store.checkoutSummary(identity),
          }),
        nextCursor: page.nextCursor,
      }
    }
    const current = await store.read(enterpriseId, input.id)
    if (current && !canReadDisbursement(current)) return forbidden
    if (current && current.id !== input.id) return conflict
    if (action === 'read') return current ? { status: 'ok' as const, record: current } : missing
    if (action === 'reconcile')
      return current ? reconcileReceipt(current, actor, scope, deps) : missing
    if (repository?.archived && action !== 'reject' && action !== 'reverse') return forbidden
    const output = (record: Disbursement) => ({ status: 'ok' as const, record })
    const budgetStore = deps.store(scope)
    const budget = await budgetStore.read(identity)
    if (!matchesBudget(budget, identity)) return conflict
    if (action === 'submit' || action === 'grant') {
      if (action === 'grant' && !manager) return forbidden
      if (!isPositivePoints(input.amount) || !validDisbursementReason(input.reason)) return invalid
      const beneficiaryId = action === 'submit' ? actor : input.beneficiaryId
      if (action === 'submit' && !(await deps.evidenceExists(scope, repositoryId!, input.evidence)))
        return invalid
      if (current) {
        return current.kind === (action === 'submit' ? 'claim' : 'reward') &&
          current.submittedBy === actor &&
          current.beneficiaryId === beneficiaryId &&
          current.amount === input.amount &&
          current.reason === input.reason &&
          (action === 'grant' ||
            (current.evidence?.fileId === input.evidence.fileId &&
              current.evidence.revisionId === input.evidence.revisionId))
          ? output(current)
          : conflict
      }
      const record = {
        ...identity,
        id: input.id,
        kind: action === 'submit' ? 'claim' : 'reward',
        beneficiaryId,
        submittedBy: actor,
        amount: input.amount,
        reason: input.reason,
        ...(action === 'submit' && { evidence: input.evidence }),
        state: 'pending',
        version: 1,
        submittedAt: now,
      } satisfies Disbursement
      if (action === 'submit') {
        await store.create(record)
        return output(record)
      }
      const next = changeConsumption(budget, record.amount)
      if (!next) return conflict
      const receipt = await deps.movePoints(
        scope,
        actor,
        record.id,
        {
          ...target,
          action: 'grant',
          userId: beneficiaryId,
          amount: record.amount,
          reason: record.reason,
          requestId: record.id,
        },
        now,
      )
      if (receipt.status !== 'ok') return receipt
      const executed = {
        ...record,
        state: 'executed' as const,
        decidedBy: actor,
        decidedAt: now,
        transactionId: receipt.transactionId,
      }
      await budgetStore.save(next)
      await store.create(executed)
      return output(executed)
    }
    if (!current) return missing
    if (action === 'reverse') {
      if (!enterpriseOwner || !manager) return forbidden
      const decision = planDisbursementReversal(current, actor, input, now)
      if (decision.status === 'replay') return output(decision.record)
      if (decision.status !== 'ready') return { status: decision.status }
      // The budget refund and the ledger reversal must compensate the same immutable grant.
      const proof = await reconcileReceipt(current, actor, scope, deps)
      if (proof.status !== 'ok') return proof
      if (proof.reconciliation !== 'matched') return conflict
      const next = changeConsumption(budget, -decision.amount)
      if (!next) return conflict
      const receipt = await deps.movePoints(
        scope,
        actor,
        current.id,
        {
          ...target,
          action: 'reverse',
          userId: current.beneficiaryId,
          transactionId: decision.transactionId,
          reason: input.reason,
        },
        now,
      )
      if (receipt.status !== 'ok') return receipt
      const reversed = { ...decision.record, reversalId: receipt.transactionId }
      await budgetStore.save(next)
      await store.save(reversed)
      return output(reversed)
    }
    if (!manager) return forbidden
    const decision = planDisbursementReview(current, actor, input, now)
    if (decision.status === 'replay') return output(decision.record)
    if (decision.status !== 'ready') return { status: decision.status }
    const decided = decision.record
    const amount = decided.amount
    if (action !== 'approve') {
      await store.save(decided)
      return output(decided)
    }
    if (!repositoryId || amount === null) return invalid
    if (current.kind === 'checkout') {
      if (
        !organization ||
        !current.interval ||
        !deps.isMember(current.beneficiaryId, organization) ||
        !(await deps.repository(scope, repositoryId, current.beneficiaryId))
      )
        return forbidden
    } else if (
      !current.evidence ||
      !(await deps.evidenceExists(scope, repositoryId, current.evidence))
    )
      return invalid
    const next = changeConsumption(budget, amount)
    if (!next) return conflict
    const receipt = await deps.movePoints(
      scope,
      actor,
      current.id,
      {
        ...target,
        action: 'grant',
        userId: current.beneficiaryId,
        amount,
        reason: current.reason,
        requestId: current.id,
      },
      now,
    )
    if (receipt.status !== 'ok') return receipt
    const executed = { ...decided, transactionId: receipt.transactionId }
    await budgetStore.save(next)
    await store.save(executed)
    return output(executed)
  })
}

async function reconcileReceipt(
  current: Disbursement,
  actor: string,
  scope: TransactionScope,
  deps: DisbursementDependencies,
) {
  const mismatch = { status: 'ok' as const, reconciliation: 'mismatch' as const }
  if (current.state !== 'executed' && current.state !== 'reversed')
    return current.transactionId || current.reversalId
      ? mismatch
      : { status: 'ok' as const, reconciliation: 'not-executed' as const }
  if (!current.transactionId || !isPositivePoints(current.amount)) return mismatch
  const receiptScope = {
    enterpriseId: current.enterpriseId,
    organizationId: current.organizationId,
    userId: current.beneficiaryId,
    financeIntentId: current.id,
  }
  const original = await deps.readPointsReceipt(scope, actor, {
    ...receiptScope,
    transactionId: current.transactionId,
  })
  if (!original) return { status: 'forbidden' } as const
  if (!matchesGrant(original, current.transactionId, current.amount)) return mismatch
  if (current.state === 'reversed') {
    if (!current.reversalId || current.reversalId === current.transactionId) return mismatch
    const reversal = await deps.readPointsReceipt(scope, actor, {
      ...receiptScope,
      transactionId: current.reversalId,
    })
    if (!reversal) return { status: 'forbidden' } as const
    if (!matchesReversal(reversal, current.reversalId, original)) return mismatch
  } else if (current.reversalId) return mismatch
  return { status: 'ok' as const, reconciliation: 'matched' as const }
}
