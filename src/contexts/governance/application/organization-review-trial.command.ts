import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import type {
  TrialCase,
  TrialIntent,
  TrialParticipants,
} from '../ports/inbound/organization-review-trial.in-port.ts'
import {
  changeVerification,
  isTrialParticipant,
  trialRecipient,
} from '../domain/organization-account-verification.entity.ts'

/** The host binds both test identities. Recheck the sender and case against the latest snapshot. */
export function reviewTrial(
  current: TrialCase | undefined,
  pair: TrialParticipants,
  sender: string,
  intent: TrialIntent,
) {
  const owner = sender === pair.owner
  if (!sender || pair.owner === pair.reviewer || !isTrialParticipant(pair, sender)) return
  if (intent.type === 'read') return { status: current?.status ?? 'empty' } as const
  const actor = { uid: sender, effectiveOwner: owner, delegatedReviewer: !owner }
  const target = { id: 'enterprise:sample', generation: 'g1', evidenceRevision: 'r1' }
  const next = changeVerification(
    current,
    target,
    actor,
    intent.caseId,
    intent.type === 'reject'
      ? { type: 'reject', reason: '企業名稱與登記資料不符' }
      : { type: intent.type },
  )
  if (!next) return
  return { status: next.status, next }
}

/** Stage only the first accepted event in the caller's transaction. Reads have no receipt. */
export async function applyTrialEvent(
  pair: TrialParticipants,
  { id, sender, intent }: { id: string; sender: string; intent: TrialIntent },
  store: {
    read: () => Promise<TrialCase | undefined>
    seen: (id: string) => Promise<boolean>
    record: (id: string, next?: TrialCase) => void
  },
  enqueue: (next: TrialCase) => void,
) {
  if (!isTrialParticipant(pair, sender)) return
  const current = await store.read()
  if (intent.type !== 'read' && (await store.seen(id))) return
  const result = reviewTrial(current, pair, sender, intent)
  if (intent.type !== 'read') store.record(id, result?.next)
  if (!result) return 'invalid'
  if (result.next) enqueue(result.next)
  return result.status
}

/** Recheck the target, the current case and its status before delayed delivery. */
export async function mayDeliverTrial(
  pair: TrialParticipants,
  to: string,
  caseId: string,
  status: string,
  ports: {
    unit: UnitOfWork
    store: (scope: TransactionScope) => { read: () => Promise<TrialCase | undefined> }
  },
) {
  if (trialRecipient(pair, status) !== to) return false
  const current = await ports.unit.run((scope) => ports.store(scope).read())
  return !!current && current.caseId === caseId && current.status === status
}
