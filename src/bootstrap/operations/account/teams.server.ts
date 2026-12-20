/** @publicServerContract */
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreOwnership } from '../../../infrastructure/persistence/organization/firestore/ownership.server.ts'
import type { TeamManagement } from '../../../contexts/governance/contracts/organization-application.api.ts'

export function platformTeams(): Promise<TeamManagement> {
  return Promise.try(() => {
    const store = firestoreOwnership(adminFirestore())
    return {
      read: store.read.bind(store),
      save: store.save.bind(store),
      removeTeam: store.removeTeam.bind(store),
    }
  })
}
