import { execute } from '../application/queries/read-account.ts'
import { accountAccess } from '../adapters/out/read-account.server.ts'

export function perform(actor: { subject: string }, input: { accountId?: string }) {
  return execute(actor, input, accountAccess)
}
