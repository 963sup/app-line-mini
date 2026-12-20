import type { Principal } from '../../../../core/identity/principal.ts'
import { manageTeams } from '../../../../contexts/governance/organization/contracts/application.ts'
import type { TeamCommand } from '../../../../contexts/governance/organization/contracts/application.ts'
import { platformTeams } from '../teams.server.ts'

export async function manageTeamsForActor({ subject }: Principal, input: TeamCommand) {
  return manageTeams(subject, input, await platformTeams())
}
