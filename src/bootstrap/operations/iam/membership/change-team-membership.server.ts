import {
  changeTeamMembership,
  type MembershipCommand,
} from '../../../../contexts/iam/contracts/application.ts'
import { platformTeams } from '../../account/teams.server.ts'

export async function changeTeamMembershipForActor(
  actor: { subject: string },
  input: MembershipCommand,
) {
  return changeTeamMembership(actor.subject, input, await platformTeams())
}
