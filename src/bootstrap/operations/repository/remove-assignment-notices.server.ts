/** @publicServerContract */
import { firestoreTransaction } from '../../../infrastructure/index.server.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'

import { prepareReminderRemoval } from '../../../infrastructure/persistence/account/firestore/source-reminder.server.ts'
import * as notifications from '../../../infrastructure/persistence/repository/firestore/inbox-cleanup.server.ts'

export async function prepareThreadRemoval(scope: TransactionScope, recipientId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const removeSubscriptions = await notifications.prepareThreadRemoval(db, transaction, recipientId)
  const removeReminders = await prepareReminderRemoval(scope, { recipientId })
  return () => {
    removeSubscriptions()
    removeReminders()
  }
}
