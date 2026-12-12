import { sameBudgetScope, isBudgetValid, type BudgetScope } from '../../../domain/budget/budget.ts'
import {
  changeConsumption,
  type Disbursement,
  type FixedEvidence,
} from '../../../domain/disbursement/disbursement.ts'
import type { DisbursementDependencies } from '../../ports/out/disbursement/disbursement-dependencies.ts'

export type DisbursementOperation = BudgetScope &
  (
    | { action: 'submit'; id: string; amount: number; reason: string; evidence: FixedEvidence }
    | { action: 'grant'; id: string; amount: number; reason: string; beneficiaryId: string }
    | { action: 'read'; id: string }
    | { action: 'reconcile'; id: string }
    | { action: 'list'; after?: string }
    | { action: 'approve' | 'reject' | 'withdraw'; id: string; version: number }
    | { action: 'reverse'; id: string; version: number; reason: string }
  )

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
    const { enterpriseId, organizationId, repositoryId, action } = input
    if (
      !enterpriseId.startsWith('enterprise:') ||
      (organizationId && !organizationId.startsWith('organization:')) ||
      (repositoryId && !organizationId) ||
      (action === 'submit' && !repositoryId)
    )
      return invalid
    if (!(await deps.userExists(scope, actor))) return forbidden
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
    const ownerGeneration = repository?.ownerGeneration ?? 0
    const matches = (record: Disbursement) =>
      sameBudgetScope(record, target) &&
      record.affiliationVersion === affiliationVersion &&
      record.ownerGeneration === ownerGeneration
    const store = deps.disbursements(scope)
    const readable = (record: Disbursement) =>
      matches(record) && (manager || record.beneficiaryId === actor)
    if (action === 'list') {
      const page = await store.list(
        { ...target, affiliationVersion, ownerGeneration },
        manager ? undefined : actor,
        input.after,
      )
      return {
        status: 'ok' as const,
        records: page.records.filter(readable),
        nextCursor: page.nextCursor,
      }
    }
    const current = await store.read(enterpriseId, input.id)
    if (current && !readable(current)) return forbidden
    if (action === 'read') return current ? { status: 'ok' as const, record: current } : missing
    if (action === 'reconcile') {
      if (!current) return missing
      if (!current.transactionId)
        return { status: 'ok' as const, reconciliation: 'not-executed' as const }
      const receiptScope = {
        enterpriseId,
        organizationId,
        userId: current.beneficiaryId,
        financeIntentId: current.id,
      }
      const original = await deps.readPointsReceipt(scope, actor, {
        ...receiptScope,
        transactionId: current.transactionId,
      })
      if (!original) return forbidden
      const valid = original.type === 'grant' && original.delta === current.amount
      if (!valid) return { status: 'ok' as const, reconciliation: 'mismatch' as const }
      if (current.state === 'reversed') {
        if (!current.reversalId)
          return { status: 'ok' as const, reconciliation: 'mismatch' as const }
        const reversal = await deps.readPointsReceipt(scope, actor, {
          ...receiptScope,
          transactionId: current.reversalId,
        })
        if (!reversal) return forbidden
        return {
          status: 'ok' as const,
          reconciliation:
            reversal.type === 'reverse' &&
            reversal.delta === -current.amount &&
            reversal.reversalOf === original.id
              ? ('matched' as const)
              : ('mismatch' as const),
        }
      }
      return {
        status: 'ok' as const,
        reconciliation: current.state === 'executed' ? ('matched' as const) : ('mismatch' as const),
      }
    }
    if (
      repository?.archived &&
      action !== 'reject' &&
      action !== 'withdraw' &&
      action !== 'reverse'
    )
      return forbidden
    const output = (record: Disbursement) => ({ status: 'ok' as const, record })
    const budgetStore = deps.store(scope)
    const budget = await budgetStore.read(target, affiliationVersion, ownerGeneration)
    if (
      !budget ||
      !isBudgetValid(budget) ||
      !sameBudgetScope(budget, target) ||
      budget.affiliationVersion !== affiliationVersion ||
      budget.ownerGeneration !== ownerGeneration
    )
      return conflict
    if (action === 'submit' || action === 'grant') {
      if (action === 'grant' && !manager) return forbidden
      if (
        !Number.isSafeInteger(input.amount) ||
        input.amount <= 0 ||
        !input.reason.trim() ||
        input.reason !== input.reason.trim() ||
        input.reason.length > 512
      )
        return invalid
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
              current.evidence?.revisionId === input.evidence.revisionId))
          ? output(current)
          : conflict
      }
      const record: Disbursement = {
        ...target,
        id: input.id,
        affiliationVersion,
        ownerGeneration,
        kind: action === 'submit' ? 'claim' : 'reward',
        beneficiaryId,
        submittedBy: actor,
        amount: input.amount,
        reason: input.reason,
        ...(action === 'submit' && { evidence: input.evidence }),
        state: 'pending',
        version: 1,
        submittedAt: now,
      }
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
      if (current.state === 'reversed')
        return current.reversedBy === actor &&
          current.version === input.version + 1 &&
          current.reversalReason === input.reason
          ? output(current)
          : conflict
      if (
        current.state !== 'executed' ||
        current.version !== input.version ||
        !current.transactionId
      )
        return conflict
      if (!input.reason.trim() || input.reason.trim() !== input.reason || input.reason.length > 512)
        return invalid
      const next = changeConsumption(budget, -current.amount)
      if (!next) return conflict
      const receipt = await deps.movePoints(
        scope,
        actor,
        current.id,
        {
          ...target,
          action: 'reverse',
          userId: current.beneficiaryId,
          transactionId: current.transactionId,
          reason: input.reason,
        },
        now,
      )
      if (receipt.status !== 'ok') return receipt
      const reversed = {
        ...current,
        state: 'reversed' as const,
        version: current.version + 1,
        reversedBy: actor,
        reversedAt: now,
        reversalId: receipt.transactionId,
        reversalReason: input.reason,
      }
      await budgetStore.save(next)
      await store.save(reversed)
      return output(reversed)
    }
    if (
      current.kind !== 'claim' ||
      (action === 'withdraw'
        ? current.submittedBy !== actor
        : !manager || current.submittedBy === actor)
    )
      return forbidden
    const state: Disbursement['state'] =
      action === 'approve' ? 'executed' : action === 'reject' ? 'rejected' : 'withdrawn'
    if (
      current.state === state &&
      current.decidedBy === actor &&
      current.version === input.version + 1
    )
      return output(current)
    if (current.state !== 'pending' || current.version !== input.version) return conflict
    const decided = {
      ...current,
      state,
      version: current.version + 1,
      decidedBy: actor,
      decidedAt: now,
    }
    if (action !== 'approve') {
      await store.save(decided)
      return output(decided)
    }
    if (
      !repositoryId ||
      !current.evidence ||
      !(await deps.evidenceExists(scope, repositoryId, current.evidence))
    )
      return invalid
    const next = changeConsumption(budget, current.amount)
    if (!next) return conflict
    const receipt = await deps.movePoints(
      scope,
      actor,
      current.id,
      {
        ...target,
        action: 'grant',
        userId: current.beneficiaryId,
        amount: current.amount,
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
