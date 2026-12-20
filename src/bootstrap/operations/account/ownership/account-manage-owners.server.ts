import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { manageOwners } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import type { OwnershipRequest } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import { platformOwnership } from '../account-ownership.server.ts'

export async function manageOwnersForActor({ subject }: Principal, input: OwnershipRequest) {
  return manageOwners(subject, input, await platformOwnership())
}
