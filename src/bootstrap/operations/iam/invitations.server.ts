/** @publicServerContract */
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreInvitations } from '../../dependencies/iam/firestore/invitations.server.ts'
import type { InvitationRepositories } from '../../../contexts/iam/contracts/application.ts'
export function accountInvitations(repositories: InvitationRepositories<TransactionScope>) {
  return firestoreInvitations(adminFirestore(), repositories)
}
