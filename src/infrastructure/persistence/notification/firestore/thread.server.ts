import { createHash } from 'node:crypto'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../integrations/firebase/admin/firestore/transaction-scope.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import {
  applyAssignment,
  type ThreadState,
  type ThreadAssignment,
  type IssueMentionFact,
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
