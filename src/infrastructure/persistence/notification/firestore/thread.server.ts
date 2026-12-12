import { createHash } from 'node:crypto'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../integrations/firebase/admin/firestore/transaction-scope.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import {
  applyAssignment,
  type ThreadState,
  type ThreadAssignment,
  type IssueMentionFact,
  type CollaborationFact,
  type CandidatePage,
} from '../../../../contexts/notification/contracts/persistence.ts'

function threadId(repositoryId: string, issueId: string, recipientId: string) {
  return createHash('sha256')
    .update(JSON.stringify(['notification.thread', repositoryId, issueId, recipientId]))
    .digest('hex')
}

/** 僅在指派版本前進時更新接收者的通知串，沿用事件處理交易。 */
export async function recordAssignment(
  db: Firestore,
  transaction: Transaction,
  event: ThreadAssignment,
) {
  const { repositoryId, issueId, recipientId, version, occurredAt } = event
  const ref = db.collection('notificationThreads').doc(threadId(repositoryId, issueId, recipientId))
  const current = (await transaction.get(ref)).data() as ThreadState | undefined
  const next = applyAssignment(current, { version, occurredAt })
  if (current !== next)
    transaction.set(ref, { repositoryId, issueId, recipientId, ...next }, { merge: true })
}

/** Read the same personal Thread as assignments; no new root collection or duplicate inbox. */
export async function readIssueMentionThread(
  scope: TransactionScope,
  event: IssueMentionFact,
  recipientId: string,
) {
  const { db, transaction } = firestoreTransaction(scope)
  const ref = db
    .collection('notificationThreads')
    .doc(threadId(event.repositoryId, event.issueId, recipientId))
  return (await transaction.get(ref)).data() as ThreadState | undefined
}

/** Stage the consumer effect; the event bus acknowledges it in the same transaction. */
export function saveIssueMentionThread(
  scope: TransactionScope,
  event: IssueMentionFact,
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
      : createHash('sha256')
          .update(
            JSON.stringify([
              'notification.thread',
              fact.resourceKind,
              fact.repositoryId,
              fact.resourceId,
              recipientId,
            ]),
          )
          .digest('hex')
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
/** Personal resource subscriptions are read in bounded pages; legacy Issue keys remain valid. */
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
      doc.get('subscribed') !== false &&
      doc.get('resourceSubscribed') !== false &&
      doc.get('occurredAt') <= fact.occurredAt &&
      typeof doc.get('recipientId') === 'string'
        ? [{ recipientId: doc.get('recipientId') as string, reason: 'subscription' as const }]
        : [],
    ),
    ...(page.size === 20 ? { next: page.docs.at(-1)!.id } : {}),
  }
}
