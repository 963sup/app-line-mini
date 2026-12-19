import type { Principal } from '../../../../core/identity/principal.ts'
import { manageTeams } from '../../../../contexts/governance/organization/contracts/application.ts'
import type { TeamCommand } from '../../../../contexts/governance/organization/contracts/application.ts'
import { validatedTeamCommand } from '../../../../contexts/governance/organization/contracts/operations/team/manage-teams.input.ts'
import { platformTeams } from '../teams.server.ts'

export async function manageTeamsForActor({ subject }: Principal, input: TeamCommand) {
  const command = validatedTeamCommand(input)
  if (!command) return { status: 'invalid' } as const
  return manageTeams(subject, command, await platformTeams())
}
