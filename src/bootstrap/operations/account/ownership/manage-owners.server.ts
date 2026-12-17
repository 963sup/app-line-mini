import type { Principal } from '../../../../core/identity/principal.ts'
import { manageOwners } from '../../../../contexts/account/contracts/application.ts'
import type { OwnershipRequest } from '../../../../contexts/account/contracts/operations/ownership/manage-owners.input.ts'
import { platformOwnership } from '../ownership.server.ts'

export async function manageOwnersForActor({ subject }: Principal, input: OwnershipRequest) {
  const services = await platformOwnership()
  if (input.action === 'inspect') return services.inspect(input.accountId, subject)
  return manageOwners(subject, input, services)
}
