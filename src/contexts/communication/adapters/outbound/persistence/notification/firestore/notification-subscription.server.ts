import { readCompleteView } from '../../../../../../../infrastructure/persistence/firestore/firestore-read-complete-view.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import {
  watchKinds,
  watchesActivity,
} from '../../../../../contracts/notification-persistence.api.ts'
import type {
  ActiveWatch,
  CandidatePage,
  CollaborationFact,
} from '../../../../../contracts/notification-persistence.api.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'

function subscriptionTransactionRef(
  scope: TransactionScope,
  subject: string,
  repositoryId: string,
) {
  const { db, transaction } = firestoreTransaction(scope)
  return {
    transaction,
    document: db.collection('repositorySubscriptions').doc(stableTupleKey([subject, repositoryId])),
  }
}
function decodeActiveWatch(since: unknown, policy: unknown): ActiveWatch | undefined {
  if (typeof since !== 'number' || !Number.isFinite(since)) return
  if (!policy || typeof policy !== 'object' || !('mode' in policy))
    throw Error('Invalid Watch policy')
  if (policy.mode === 'all' || policy.mode === 'ignored')
    return { since, policy: { mode: policy.mode } }
  if (
    policy.mode === 'custom' &&
    'kinds' in policy &&
    Array.isArray(policy.kinds) &&
    policy.kinds.length &&
    policy.kinds.every((kind) => watchKinds.includes(kind))
  )
    return { since, policy: { mode: 'custom', kinds: policy.kinds } }
  throw Error('Invalid Watch policy')
}
export async function readWatch(scope: TransactionScope, subject: string, repositoryId: string) {
  const { transaction, document } = subscriptionTransactionRef(scope, subject, repositoryId)
  const record = await transaction.get(document)
  return record.exists ? decodeActiveWatch(record.get('since'), record.get('policy')) : undefined
}
export function saveWatch(
  scope: TransactionScope,
  subject: string,
  repositoryId: string,
  watch: ActiveWatch | undefined,
) {
  const { transaction, document } = subscriptionTransactionRef(scope, subject, repositoryId)
  if (watch) transaction.set(document, { subject, repositoryId, ...watch })
  else transaction.delete(document)
}
/** Each page is reauthorized and evaluated under the consumer transaction, not at enqueue time. */
export async function watchCandidatePage(
  scope: TransactionScope,
  fact: CollaborationFact,
  cursor?: string,
): Promise<CandidatePage> {
  const { db, transaction } = firestoreTransaction(scope)
  const query = db
    .collection('repositorySubscriptions')
    .where('repositoryId', '==', fact.repositoryId)
    .orderBy('__name__')
    .limit(20)
  const page = await transaction.get(cursor ? query.startAfter(cursor) : query)
  return {
    candidates: page.docs.flatMap((doc) =>
      typeof doc.get('subject') === 'string' &&
      watchesActivity(
        decodeActiveWatch(doc.get('since'), doc.get('policy')),
        fact.resourceKind,
        fact.occurredAt,
      )
        ? [{ recipientId: doc.get('subject') as string, reason: 'watch' as const }]
        : [],
    ),
    ...(page.size === 20 ? { next: page.docs.at(-1)!.id } : {}),
  }
}

/** Community projections still evaluate visibility in the source's read snapshot. */
export async function readActiveWatchSubjects(scope: TransactionScope, repositoryId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  return (
    await readCompleteView(
      transaction,
      db
        .collection('repositorySubscriptions')
        .where('repositoryId', '==', repositoryId)
        .select('subject', 'since', 'policy'),
    )
  ).docs.flatMap((doc) => {
    const watch = decodeActiveWatch(doc.get('since'), doc.get('policy'))
    return watch && watch.policy.mode !== 'ignored' ? [doc.get('subject') as unknown] : []
  })
}
