import type { OwnerCommand } from '../../ports/in/ownership/manage-owners.ts'
import type { OwnershipServices } from '../../ports/out/ownership/manage-owners.ts'

export function manageOwners(
  subject: string,
  input: OwnerCommand | { action: 'inspect'; accountId: string },
  services: OwnershipServices,
) {
  if (input.action === 'inspect') return services.inspect(input.accountId, subject)
  if (input.action === 'create')
    return services.create(input.accountId, subject, input.name, input.organizationId)
  if (input.action === 'visibility')
    return services.setVisibility(subject, input.accountId, input.expectedVersion, input.visible)
  if (input.action === 'rename')
    return services.rename(subject, input.accountId, input.expectedVersion, input.name)
  if (input.action === 'delete')
    return services.remove(subject, input.accountId, input.expectedVersion)
  return services.change(subject, input)
}
