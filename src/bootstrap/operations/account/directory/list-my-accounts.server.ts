import type { Principal } from '../../../../core/identity/principal.ts'
import { listMyAccounts } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import { directory } from '../../../dependencies/account/firestore/list-my-accounts.server.ts'

export function listMyAccountsForActor(
  actor: Principal,
  input: { accountId?: string; teamId?: string },
) {
  return listMyAccounts(actor.subject, input, directory)
}
