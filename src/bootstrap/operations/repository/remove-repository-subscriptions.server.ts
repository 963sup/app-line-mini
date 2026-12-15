/** @publicServerContract */
import { firestoreTransaction } from '../../../infrastructure/index.server.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'

import { prepareReminderRemoval } from '../../../infrastructure/persistence/account/firestore/source-reminder.server.ts'
import * as notifications from '../../../infrastructure/persistence/repository/firestore/inbox-cleanup.server.ts'

export async function prepareRepositorySubscriptionRemoval(
  scope: TransactionScope,
  repositoryId: string,
) {
  const { db, transaction } = firestoreTransaction(scope)
  const removeSubscriptions = await notifications.prepareRepositorySubscriptionRemoval(
    db,
    transaction,
    repositoryId,
  )
  const removeReminders = await prepareReminderRemoval(scope, { repositoryId })
  return () => {
    removeSubscriptions()
    removeReminders()
  }
}

export async function repositoryWatchers(scope: TransactionScope, repositoryId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  return notifications.repositoryWatchers(db, transaction, repositoryId)
}
