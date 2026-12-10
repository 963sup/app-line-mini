import { changeDirectOwners } from '../../../domain/ownership/ownership.ts'
import type { OwnershipServices } from '../../ports/out/ownership/manage-owners.ts'

export type OwnerCommand =
  | { action: 'create'; accountId: string; name?: string; organizationId?: string }
  | { action: 'rename'; accountId: string; expectedVersion: number; name: string }
  | { action: 'delete'; accountId: string; expectedVersion: number }
  | {
      action: 'grant' | 'remove' | 'transfer'
      accountId: string
      expectedVersion: number
      userId: string
    }

export function manageOwners(subject: string, input: OwnerCommand, services: OwnershipServices) {
  if (input.action === 'create')
    return services.create(input.accountId, subject, input.name, input.organizationId)
  if (input.action === 'rename')
    return services.rename(subject, input.accountId, input.expectedVersion, input.name)
  if (input.action === 'delete')
    return services.remove(subject, input.accountId, input.expectedVersion)
  if (!('userId' in input)) throw new Error('missing ownership change')
  const { action, userId } = input
  return services.change(subject, input.accountId, input.expectedVersion, (facts) =>
    changeDirectOwners(facts, action, subject, userId),
  )
}
