import type { Principal } from '../../../../core/identity/principal.ts'
import { manageTeams } from '../../../../contexts/account/contracts/application.ts'
import type { TeamCommand } from '../../../../contexts/account/contracts/application.ts'
import { parseManageTeamsInput } from '../../../../contexts/account/contracts/operations/team/manage-teams.input.ts'
import { platformTeams } from '../teams.server.ts'

type TeamInput<TAction extends 'create' | 'rename' | 'delete'> = Omit<
  Extract<TeamCommand, { action: TAction }>,
  'action'
>

async function runTeamCommand({ subject }: Principal, input: TeamCommand) {
  let command
  try {
    command = parseManageTeamsInput(input)
  } catch {
    return { status: 'invalid' } as const
  }
  return manageTeams(subject, command, await platformTeams())
}

function createTeam(actor: Principal, input: TeamInput<'create'>) {
  return runTeamCommand(actor, { ...input, action: 'create' })
}

function renameTeam(actor: Principal, input: TeamInput<'rename'>) {
  return runTeamCommand(actor, { ...input, action: 'rename' })
}

function deleteTeam(actor: Principal, input: TeamInput<'delete'>) {
  return runTeamCommand(actor, { ...input, action: 'delete' })
}

export async function manageTeamsForActor(actor: Principal, input: TeamCommand) {
  switch (input.action) {
    case 'create':
      return createTeam(actor, input)
    case 'rename':
      return renameTeam(actor, input)
    case 'delete':
      return deleteTeam(actor, input)
    default:
      return manageTeams(actor.subject, input, await platformTeams())
  }
}
