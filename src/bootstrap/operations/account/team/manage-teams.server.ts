import type { Principal } from '../../../../core/identity/principal.ts'
import { manageTeams } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import type { TeamCommand } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import { platformTeams } from '../teams.server.ts'

export async function manageTeamsForActor({ subject }: Principal, input: TeamCommand) {
  return manageTeams(subject, input, await platformTeams())
}
