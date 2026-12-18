import type { Principal } from '../../../../core/identity/principal.ts'
import { manageOwners } from '../../../../contexts/iam/contracts/application.ts'
import type { OwnershipRequest } from '../../../../contexts/iam/contracts/operations/ownership/manage-owners.input.ts'
import { platformOwnership } from '../ownership.server.ts'

export async function manageOwnersForActor({ subject }: Principal, input: OwnershipRequest) {
  return manageOwners(subject, input, await platformOwnership())
}
