/** @publicServerContract */
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { prepareInboxRemoval } from '../../../contexts/communication/contracts/notification-application.api.ts'
import { prepareReminderRemoval } from '../../../contexts/communication/adapters/outbound/persistence/notification/firestore/notification-source-reminder.server.ts'
import { prepareSubscriptionRemoval } from '../../../contexts/communication/adapters/outbound/persistence/notification/firestore/notification-inbox-cleanup.server.ts'

export function prepareThreadRemoval(scope: TransactionScope, recipientId: string) {
  return prepareInboxRemoval(
    scope,
    { recipientId },
    prepareSubscriptionRemoval,
    prepareReminderRemoval,
  )
}
