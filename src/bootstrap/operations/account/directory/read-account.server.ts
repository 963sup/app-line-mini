import type { Principal } from '../../../../core/identity/principal.ts'
import { readAccount } from '../../../../contexts/account/contracts/application.ts'
import { accountAccess } from '../../../dependencies/account/directory/read-account.server.ts'

export function readAccountForActor(actor: Principal, input: { accountId?: string }) {
  return readAccount(actor, input, accountAccess)
}
