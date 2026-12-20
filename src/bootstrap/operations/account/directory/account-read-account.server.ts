import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { readAccount } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import { personalAccount } from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-personal-account.server.ts'

export function readAccountForActor(actor: Principal, input: { accountId?: string }) {
  return readAccount(actor, input, { find: personalAccount })
}
