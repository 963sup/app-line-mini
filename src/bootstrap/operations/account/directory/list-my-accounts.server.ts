import { listMyAccounts } from '../../../../contexts/account/contracts/application.ts'
import {
  directory,
  listTeams,
} from '../../../dependencies/account/firestore/list-my-accounts.server.ts'

export function listMyAccountsForActor(
  actor: { subject: string },
  input: { accountId?: string; teamId?: string },
) {
  return listMyAccounts(actor.subject, input, directory, listTeams)
}
