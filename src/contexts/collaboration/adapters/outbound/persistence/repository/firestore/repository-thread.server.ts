import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type {
  CandidatePage,
  CollaborationFact,
  ThreadAssignment,
  ThreadState,
} from '../../../../../../communication/contracts/notification-persistence.api.ts'

function threadId(repositoryId: string, issueId: string, recipientId: string) {
  return stableTupleKey(['notification.thread', repositoryId, issueId, recipientId])
}

/** Assignments and mentions share one stable personal Issue thread. */
export async function readIssueThread(
  scope: TransactionScope,
  event: Pick<ThreadAssignment, 'repositoryId' | 'issueId'>,
  recipientId: string,
) {
  const { db, transaction } = firestoreTransaction(scope)
  const ref = db
    .collection('notificationThreads')
    .doc(threadId(event.repositoryId, event.issueId, recipientId))
  return (await transaction.get(ref)).data() as ThreadState | undefined
}

/** Stage the consumer effect; the event bus acknowledges it in the same transaction. */
export function saveIssueThread(
  scope: TransactionScope,
  event: Pick<ThreadAssignment, 'repositoryId' | 'issueId'>,
  recipientId: string,
  state: ThreadState,
) {
  const { db, transaction } = firestoreTransaction(scope)
  const ref = db
    .collection('notificationThreads')
    .doc(threadId(event.repositoryId, event.issueId, recipientId))
  transaction.set(
    ref,
    { repositoryId: event.repositoryId, issueId: event.issueId, recipientId, ...state },
    { merge: true },
  )
}

function collaborationRef(scope: TransactionScope, fact: CollaborationFact, recipientId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const id =
    fact.resourceKind === 'issue'
      ? threadId(fact.repositoryId, fact.resourceId, recipientId)
      : stableTupleKey([
          'notification.thread',
          fact.resourceKind,
          fact.repositoryId,
          fact.resourceId,
          recipientId,
        ])
  return { transaction, ref: db.collection('notificationThreads').doc(id) }
}
export async function readCollaborationThread(
  scope: TransactionScope,
  fact: CollaborationFact,
  recipientId: string,
) {
  const { transaction, ref } = collaborationRef(scope, fact, recipientId)
  return (await transaction.get(ref)).data() as ThreadState | undefined
}
export function saveCollaborationThread(
  scope: TransactionScope,
  fact: CollaborationFact,
  recipientId: string,
  state: ThreadState,
) {
  const { transaction, ref } = collaborationRef(scope, fact, recipientId)
  transaction.set(
    ref,
    {
      repositoryId: fact.repositoryId,
      ...(fact.resourceKind === 'issue'
        ? { issueId: fact.resourceId }
        : { resourceKind: fact.resourceKind, resourceId: fact.resourceId }),
      recipientId,
      ...state,
    },
    { merge: true },
  )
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
