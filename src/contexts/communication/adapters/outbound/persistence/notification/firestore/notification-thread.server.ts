import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type {
  CandidatePage,
  CollaborationFact,
  ThreadAssignment,
  ThreadState,
} from '../../../../../contracts/notification-persistence.api.ts'

type ThreadSource =
  | Pick<ThreadAssignment, 'repositoryId' | 'issueId'>
  | Pick<CollaborationFact, 'repositoryId' | 'resourceKind' | 'resourceId'>

function threadReference(scope: TransactionScope, source: ThreadSource, recipientId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const { repositoryId } = source
  const { resourceKind, resourceId } =
    'resourceKind' in source
      ? source
      : { resourceKind: 'issue' as const, resourceId: source.issueId }
  const issue = resourceKind === 'issue'
  const key = stableTupleKey([
    'notification.thread',
    ...(issue ? [] : [resourceKind]),
    repositoryId,
    resourceId,
    recipientId,
  ])
  return {
    transaction,
    ref: db.collection('notificationThreads').doc(key),
    fields: {
      repositoryId,
      ...(issue ? { issueId: resourceId } : { resourceKind, resourceId }),
      recipientId,
    },
  }
}

/** Assignments, mentions and collaboration share the same source/recipient Thread. */
export async function readNotificationThread(
  scope: TransactionScope,
  source: ThreadSource,
  recipientId: string,
) {
  const { transaction, ref } = threadReference(scope, source, recipientId)
  return (await transaction.get(ref)).data() as ThreadState | undefined
}

/** Stage the consumer effect; the event bus acknowledges it in the same transaction. */
export function saveNotificationThread(
  scope: TransactionScope,
  source: ThreadSource,
  recipientId: string,
  state: ThreadState,
) {
  const { transaction, ref, fields } = threadReference(scope, source, recipientId)
  transaction.set(ref, { ...fields, ...state }, { merge: true })
}
/** Scan explicit resource subscriptions in bounded pages. */
export async function subscribedCandidatePage(
  scope: TransactionScope,
  fact: CollaborationFact,
  cursor?: string,
): Promise<CandidatePage> {
  const { db, transaction } = firestoreTransaction(scope)
  const query = db
    .collection('notificationThreads')
    .where(fact.resourceKind === 'issue' ? 'issueId' : 'resourceId', '==', fact.resourceId)
    .orderBy('__name__')
    .limit(20)
  const page = await transaction.get(cursor ? query.startAfter(cursor) : query)
  return {
    candidates: page.docs.flatMap((doc) =>
      doc.get('repositoryId') === fact.repositoryId &&
      (doc.get('resourceKind') ?? 'issue') === fact.resourceKind &&
      doc.get('subscribed') === true &&
      doc.get('resourceSubscribed') === true &&
      doc.get('occurredAt') <= fact.occurredAt &&
      typeof doc.get('recipientId') === 'string'
        ? [{ recipientId: doc.get('recipientId') as string, reason: 'subscription' as const }]
        : [],
    ),
    ...(page.size === 20 ? { next: page.docs.at(-1)!.id } : {}),
  }
}
