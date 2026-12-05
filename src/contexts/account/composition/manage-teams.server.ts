import { execute, type TeamCommand } from '../application/commands/manage-teams.ts'
import { parse } from '../adapters/in/manage-teams.input.ts'
import { platformTeams } from '../adapters/out/manage-teams.server.ts'

type Actor = { subject: string }
type TeamInput<Action extends 'create' | 'rename' | 'delete'> = Omit<
  Extract<TeamCommand, { action: Action }>,
  'action'
>

async function runTeamCommand({ subject }: Actor, input: TeamCommand) {
  let command
  try {
    command = parse(input)
  } catch {
    return { status: 'invalid' } as const
  }
  return execute(subject, command, await platformTeams())
}

export function createTeam(actor: Actor, input: TeamInput<'create'>) {
  return runTeamCommand(actor, { ...input, action: 'create' })
}

export function renameTeam(actor: Actor, input: TeamInput<'rename'>) {
  return runTeamCommand(actor, { ...input, action: 'rename' })
}

export function deleteTeam(actor: Actor, input: TeamInput<'delete'>) {
  return runTeamCommand(actor, { ...input, action: 'delete' })
}

export async function perform(actor: Actor, input: TeamCommand) {
  switch (input.action) {
    case 'create':
      return createTeam(actor, input)
    case 'rename':
      return renameTeam(actor, input)
    case 'delete':
      return deleteTeam(actor, input)
    default:
      return execute(actor.subject, input, await platformTeams())
  }
}
