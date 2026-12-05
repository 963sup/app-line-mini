import { execute, type EligibilityCommand } from '../application/commands/change-owner-eligibility.ts'
import { platformOwnership } from '../adapters/out/change-owner-eligibility.server.ts'

export async function perform(actor: { subject: string }, input: EligibilityCommand) {
  const services = await platformOwnership()
  return execute(actor.subject, input, services.change)
}
