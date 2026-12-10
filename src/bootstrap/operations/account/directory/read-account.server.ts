import { readAccount } from '../../../../contexts/account/contracts/application.ts'
import { accountAccess } from '../../../dependencies/account/directory/read-account.server.ts'

export function readAccountForActor(actor: { subject: string }, input: { accountId?: string }) {
  return readAccount(actor, input, accountAccess)
}
