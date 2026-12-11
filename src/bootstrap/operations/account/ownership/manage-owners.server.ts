import type { Principal } from '../../../../core/identity/principal.ts'
import { manageOwners } from '../../../../contexts/account/contracts/application.ts'
import type { OwnershipRequest } from '../../../../contexts/account/contracts/operations/ownership/manage-owners.input.ts'
import { platformOwnership } from '../ownership.server.ts'

export async function mutateOwnersForActor(
  { subject }: Principal,
  input: Parameters<typeof manageOwners>[1],
) {
  return manageOwners(subject, input, await platformOwnership())
}

export async function manageOwnersForActor({ subject }: Principal, input: OwnershipRequest) {
  if (input.action === 'inspect')
    return (await platformOwnership()).inspect(input.accountId, subject)
  return mutateOwnersForActor({ subject }, input)
}
