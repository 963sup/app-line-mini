import {
  changeOwnerEligibility,
  type EligibilityCommand,
} from '../../../../contexts/iam/contracts/application.ts'
import { platformOwnership } from '../../account/ownership.server.ts'

export async function changeOwnerEligibilityForActor(
  actor: { subject: string },
  input: EligibilityCommand,
) {
  const services = await platformOwnership()
  return changeOwnerEligibility(actor.subject, input, services.change)
}
