/** @publicServerContract */
import { accountOwnershipStore } from './ownership/ownership-store.server.ts'
import { mayManageOwners } from '../iam/account-access.server.ts'
import { ownershipServices } from '../../../contexts/iam/contracts/application.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { personalAccount } from '../../../infrastructure/persistence/iam/firestore/personal-account.server.ts'

export function platformOwnership() {
  return Promise.try(() => {
    return ownershipServices(accountOwnershipStore(adminFirestore()), mayManageOwners, async (id) =>
      Boolean(await personalAccount(id)),
    )
  })
}
