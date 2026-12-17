import type { Principal } from '../../../../core/identity/principal.ts'
import { changeOwnerEligibility } from '../../../../contexts/iam/contracts/application.ts'
import type { EligibilityCommand } from '../../../../contexts/iam/contracts/application.ts'
import { platformOwnership } from '../../account/ownership.server.ts'

export async function changeOwnerEligibilityForActor(actor: Principal, input: EligibilityCommand) {
  const services = await platformOwnership()
  return changeOwnerEligibility(actor.subject, input, services.change)
}
