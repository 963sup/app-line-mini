import type { PrivateDestination } from '../domain/notification-subscription-private-delivery.policy.ts'
import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'

export async function updatePrivateDelivery(
  input: PrivateDestination,
  ports: {
    principal: (to: string) => Promise<{ subject: string } | undefined>
    work: () => UnitOfWork
    record: (scope: TransactionScope, id: string, input: PrivateDestination) => Promise<boolean>
  },
) {
  const actor = await ports.principal(input.to)
  if (!actor) return false
  return ports.work().run((scope) => ports.record(scope, actor.subject, input))
}
