import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import {
  applyAssignment,
  type ThreadState,
  type ThreadAssignment,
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
