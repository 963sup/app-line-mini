import { execute, type MembershipCommand } from '../application/commands/change-team-membership.ts'
import { platformTeams } from '../adapters/out/change-team-membership.server.ts'

export async function perform(actor: { subject: string }, input: MembershipCommand) {
  return execute(actor.subject, input, await platformTeams())
}
