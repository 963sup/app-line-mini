/** @publicServerContract */
import { adminFirestore } from '../../../infrastructure/index.server.ts'
import { firestoreOwnership } from '../../../infrastructure/persistence/account/firestore/ownership.server.ts'
import { mayManageOwners } from '../iam/account-access.server.ts'
import type { TeamManagement } from '../../../contexts/account/contracts/application.ts'

export function platformTeams(): Promise<TeamManagement> {
  return Promise.try(() => {
    const store = firestoreOwnership(adminFirestore())
    return {
      read: store.read.bind(store),
      save: store.save.bind(store),
      removeTeam: store.removeTeam.bind(store),
      mayManage: mayManageOwners,
    }
  })
}
