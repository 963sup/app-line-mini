/** @publicServerContract */
import { accountOwnershipStore } from './ownership/ownership-store.server.ts'
import { mayManageOwners } from '../iam/account-access.server.ts'
import { ownershipServices } from '../../../contexts/account/contracts/application.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { personalAccount } from '../../../infrastructure/persistence/account/firestore/personal-account.server.ts'

export async function platformOwnership() {
  return ownershipServices(accountOwnershipStore(adminFirestore()), mayManageOwners, async (id) =>
    Boolean(await personalAccount(id)),
  )
}
