import type { Principal } from '../../../../core/identity/principal.ts'
import { changeTeamMembership } from '../../../../contexts/governance/organization/contracts/application.ts'
import type { MembershipCommand } from '../../../../contexts/governance/organization/contracts/application.ts'
import { platformTeams } from '../../account/teams.server.ts'

export async function changeTeamMembershipForActor(actor: Principal, input: MembershipCommand) {
  return changeTeamMembership(actor.subject, input, await platformTeams())
}
