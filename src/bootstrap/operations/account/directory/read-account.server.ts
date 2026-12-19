import type { Principal } from '../../../../core/identity/principal.ts'
import { readAccount } from '../../../../contexts/iam/contracts/application.ts'
import { personalAccount } from '../../../../infrastructure/persistence/iam/firestore/personal-account.server.ts'

export function readAccountForActor(actor: Principal, input: { accountId?: string }) {
  return readAccount(actor, input, { find: personalAccount })
}
