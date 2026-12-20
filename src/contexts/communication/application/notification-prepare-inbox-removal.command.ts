import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'

type Target = { recipientId: string } | { repositoryId: string }
type PrepareRemoval = (scope: TransactionScope, target: Target) => Promise<() => void>

/** Account and repository deletion stage inbox and reminder effects after all source reads. */
export async function prepareInboxRemoval(
  scope: TransactionScope,
  target: Target,
  prepareSubscriptions: PrepareRemoval,
  prepareReminders: PrepareRemoval,
) {
  const removeSubscriptions = await prepareSubscriptions(scope, target)
  const removeReminders = await prepareReminders(scope, target)
  return () => {
    removeSubscriptions()
    removeReminders()
  }
}
