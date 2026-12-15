import type { Principal } from '../../../../core/identity/principal.ts'
import { changeOwnerEligibility } from '../../../../contexts/iam/contracts/application.ts'
import type { EligibilityCommand } from '../../../../contexts/iam/contracts/application.ts'
import { platformOwnership } from '../../account/ownership.server.ts'
import { mutateOwnersForActor } from '../../account/ownership/manage-owners.server.ts'

export async function changeOwnerEligibilityForActor(actor: Principal, input: EligibilityCommand) {
  if (input.action === 'revoke-owner')
    return mutateOwnersForActor(actor, { ...input, action: 'remove' })
  const services = await platformOwnership()
  return changeOwnerEligibility(actor.subject, input, services.change)
}
