import type { OwnershipRequest } from '../ports/inbound/organization-manage-owners.in-port.ts'
import type { OwnershipServices } from '../ports/outbound/organization-manage-owners.out-port.ts'

export function manageOwners(
  subject: string,
  input: OwnershipRequest,
  services: OwnershipServices,
) {
  if (input.action === 'admission')
    return services.admission?.(subject, input) ?? Promise.resolve({ status: 'forbidden' } as const)
  if (input.action === 'create-in-enterprise')
    return services.create(input.accountId, subject, input.name, undefined, input.enterpriseId)
  if (input.action === 'inspect') return services.inspect(input.accountId, subject)
  if (input.action === 'create')
    return services.create(input.accountId, subject, input.name, input.organizationId)
  if (input.action === 'company-profile')
    return (
      services.updateProfile?.(subject, input.accountId, input.expectedVersion, input.profile) ??
      Promise.resolve({ status: 'forbidden' } as const)
    )
  if (input.action === 'visibility')
    return services.setVisibility(subject, input.accountId, input.expectedVersion, input.visible)
  if (input.action === 'rename')
    return services.rename(subject, input.accountId, input.expectedVersion, input.name)
  if (input.action === 'delete')
    return services.remove(subject, input.accountId, input.expectedVersion)
  return services.change(subject, input)
}
