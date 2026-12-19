import type { PrivateDestination } from '../../../domain/subscription/private-delivery.ts'
import type { UnitOfWork } from '../../../../../../core/transaction/unit-of-work.ts'
import type { TransactionScope } from '../../../../../../core/transaction/scope.ts'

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
