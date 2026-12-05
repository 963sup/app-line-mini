/** @publicServerContract */
import { firestoreOwnership } from './persistence.server.ts'
import { mayManageOwners } from '../../iam/composition/account-access.server.ts'
import { ownershipServices } from '../application/services/ownership.ts'
import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { personalAccount } from '../adapters/out/personal-account.server.ts'

export async function platformOwnership() {
  return ownershipServices(
    firestoreOwnership(identityFirestore()),
    mayManageOwners,
    async (id) => Boolean(await personalAccount(id)),
  )
}
