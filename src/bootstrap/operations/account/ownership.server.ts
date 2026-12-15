/** @publicServerContract */
import { accountOwnershipStore } from './ownership/ownership-store.server.ts'
import { mayManageOwners } from '../iam/account-access.server.ts'
import { ownershipServices } from '../../../contexts/account/contracts/application.ts'
import { adminFirestore } from '../../../infrastructure/index.server.ts'
import { personalAccount } from '../../../infrastructure/persistence/account/firestore/personal-account.server.ts'

export function platformOwnership() {
  return Promise.try(() => {
    return ownershipServices(accountOwnershipStore(adminFirestore()), mayManageOwners, async (id) =>
      Boolean(await personalAccount(id)),
    )
  })
}
