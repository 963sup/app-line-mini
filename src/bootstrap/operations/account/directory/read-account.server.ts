import type { Principal } from '../../../../core/identity/principal.ts'
import { readAccount } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import { personalAccount } from '../../../../infrastructure/persistence/organization/firestore/personal-account.server.ts'

export function readAccountForActor(actor: Principal, input: { accountId?: string }) {
  return readAccount(actor, input, { find: personalAccount })
}
