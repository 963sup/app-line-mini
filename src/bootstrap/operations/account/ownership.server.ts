/** @publicServerContract */
import { accountOwnershipStore } from './ownership/ownership-store.server.ts'
import { ownershipServices } from '../../../contexts/governance/contracts/organization-application.api.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { personalAccount } from '../../../infrastructure/persistence/organization/firestore/personal-account.server.ts'

export function platformOwnership() {
  return Promise.try(() => {
    return ownershipServices(accountOwnershipStore(adminFirestore()), undefined, async (id) =>
      Boolean(await personalAccount(id)),
    )
  })
}
