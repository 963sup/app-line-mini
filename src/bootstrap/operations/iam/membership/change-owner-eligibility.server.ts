import type { Principal } from '../../../../core/identity/principal.ts'
import { platformTeams } from '../../account/teams.server.ts'
import {
  changeOwnerEligibility,
  setMembershipVisibility,
} from '../../../../contexts/governance/organization/contracts/application.ts'
import type { EligibilityCommand } from '../../../../contexts/governance/organization/contracts/application.ts'
import { platformOwnership } from '../../account/ownership.server.ts'

export async function changeOwnerEligibilityForActor(
  actor: Principal,
  input:
    | EligibilityCommand
    | {
        action: 'membership-visibility'
        accountId: string
        userId: string
        visible: boolean
        expectedVersion: number
      },
) {
  if (input.action === 'membership-visibility')
    return setMembershipVisibility(actor.subject, input, await platformTeams())
  const services = await platformOwnership()
  return changeOwnerEligibility(actor.subject, input, services.change)
}
