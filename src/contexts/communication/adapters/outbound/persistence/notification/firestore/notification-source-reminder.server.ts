import type { Firestore } from 'firebase-admin/firestore'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { reminderTargetParts } from '../../../../../contracts/notification-persistence.api.ts'
import type {
  SourceReminder,
  SourceReminderTarget,
} from '../../../../../contracts/notification-persistence.api.ts'

const reminders = (db: Firestore) => db.collection('sourceReminderSubscriptions')

export function sourceReminderStore(scope: TransactionScope) {
  const { db, transaction } = firestoreTransaction(scope)
  const collection = reminders(db)
  const idFor = (subject: string, target: SourceReminderTarget) =>
    stableTupleKey([subject, ...reminderTargetParts(target)])
  return {
    async read(subject: string, target: SourceReminderTarget) {
      return (await transaction.get(collection.doc(idFor(subject, target)))).data() as
        | SourceReminder
        | undefined
    },
    async readById(id: string) {
      return (await transaction.get(collection.doc(id))).data() as SourceReminder | undefined
    },
    async list(subject: string) {
      const rows = await transaction.get(
        collection.where('recipientId', '==', subject).where('enabled', '==', true).limit(101),
      )
      return rows.docs.map((doc) => doc.data() as SourceReminder)
    },
    save(record: SourceReminder) {
      transaction.set(collection.doc(idFor(record.recipientId, record.target)), record)
    },
  }
}

/** Bound a scheduler invocation, using only a native indexed deadline query. */
export async function dueSourceReminderIds(db: Firestore, now: number) {
  const rows = await reminders(db)
    .where('nextAt', '>=', 0)
    .where('nextAt', '<=', now)
    .orderBy('nextAt')
    .limit(100)
    .get()
  return rows.docs.map((doc) => doc.id)
}

/** Read before any writes so account and repository cleanup can commit atomically. */
export async function prepareReminderRemoval(
  scope: TransactionScope,
  target: { recipientId: string } | { repositoryId: string },
) {
  const { db, transaction } = firestoreTransaction(scope)
  const rows = await transaction.get(
    'recipientId' in target
      ? reminders(db).where('recipientId', '==', target.recipientId)
      : reminders(db).where('target.repositoryId', '==', target.repositoryId),
  )
  return () => {
    const active = firestoreTransaction(scope).transaction
    for (const row of rows.docs) active.delete(row.ref)
  }
}
