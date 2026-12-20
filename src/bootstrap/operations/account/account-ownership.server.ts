/** @publicServerContract */
import { accountOwnershipStore } from './ownership/account-ownership-store.server.ts'
import { ownershipServices } from '../../../contexts/governance/contracts/organization-application.api.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { personalAccount } from '../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-personal-account.server.ts'

export function platformOwnership() {
  return Promise.try(() => {
    return ownershipServices(accountOwnershipStore(adminFirestore()), undefined, async (id) =>
      Boolean(await personalAccount(id)),
    )
  })
}
