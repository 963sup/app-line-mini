/** @publicServerContract */
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { prepareInboxRemoval } from '../../../contexts/communication/contracts/notification-application.api.ts'
import { prepareReminderRemoval } from '../../../infrastructure/persistence/notification/firestore/source-reminder.server.ts'
import { prepareSubscriptionRemoval } from '../../../infrastructure/persistence/notification/firestore/inbox-cleanup.server.ts'

export { repositoryWatchers } from '../../../infrastructure/persistence/notification/firestore/inbox-cleanup.server.ts'

export function prepareRepositorySubscriptionRemoval(
  scope: TransactionScope,
  repositoryId: string,
) {
  return prepareInboxRemoval(
    scope,
    { repositoryId },
    prepareSubscriptionRemoval,
    prepareReminderRemoval,
  )
}
