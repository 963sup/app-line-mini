import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { platformTeams } from '../../account/account-teams.server.ts'
import { setMembershipVisibility } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import type { EligibilityCommand } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import { platformOwnership } from '../../account/account-ownership.server.ts'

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
  return services.change(actor.subject, input)
}
