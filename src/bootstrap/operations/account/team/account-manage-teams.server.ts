import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { manageTeams } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import type { TeamCommand } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import { platformTeams } from '../account-teams.server.ts'

export async function manageTeamsForActor({ subject }: Principal, input: TeamCommand) {
  return manageTeams(subject, input, await platformTeams())
}
