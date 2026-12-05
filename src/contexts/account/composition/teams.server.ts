/** @publicServerContract */
import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreOwnership } from './persistence.server.ts'
import { mayManageOwners } from '../../iam/composition/account-access.server.ts'
import type { TeamManagement } from '../application/ports/out/manage-teams.ts'

export async function platformTeams(): Promise<TeamManagement> {
  const { read, save, removeTeam } = firestoreOwnership(identityFirestore())
  return { read, save, removeTeam, mayManage: mayManageOwners }
}
