import { execute } from '../application/queries/list-my-accounts.ts'
import { directory, listTeams } from '../adapters/out/list-my-accounts.server.ts'

export function perform(actor: { subject: string }, input: { accountId?: string; teamId?: string }) {
  return execute(actor.subject, input, directory, listTeams)
}
