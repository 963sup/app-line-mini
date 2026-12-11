/** @publicServerContract */
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreOwnership } from '../../../infrastructure/persistence/account/firestore/ownership.server.ts'
import { mayManageOwners } from '../iam/account-access.server.ts'
import type { TeamManagement } from '../../../contexts/account/contracts/application.ts'

export async function platformTeams(): Promise<TeamManagement> {
  const { read, save, removeTeam } = firestoreOwnership(adminFirestore())
  return { read, save, removeTeam, mayManage: mayManageOwners }
}
