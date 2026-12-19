/** @publicServerContract */
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { prepareInboxRemoval } from '../../../contexts/collaboration/repository/contracts/application.ts'
import { prepareReminderRemoval } from '../../../infrastructure/persistence/iam/firestore/source-reminder.server.ts'
import { prepareSubscriptionRemoval } from '../../../infrastructure/persistence/repository/firestore/inbox-cleanup.server.ts'

export { repositoryWatchers } from '../../../infrastructure/persistence/repository/firestore/inbox-cleanup.server.ts'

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
