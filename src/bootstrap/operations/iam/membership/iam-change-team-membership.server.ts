import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { changeTeamMembership } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import type { MembershipCommand } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import { platformTeams } from '../../account/account-teams.server.ts'

export async function changeTeamMembershipForActor(actor: Principal, input: MembershipCommand) {
  return changeTeamMembership(actor.subject, input, await platformTeams())
}
