/** @publicServerContract */
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreOwnership } from '../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-ownership.server.ts'
import type { TeamManagement } from '../../../contexts/governance/contracts/organization-application.api.ts'

export function platformTeams(): Promise<TeamManagement> {
  return Promise.try(() => {
    const { read, save, removeTeam } = firestoreOwnership(adminFirestore())
    return { read, save, removeTeam }
  })
}
