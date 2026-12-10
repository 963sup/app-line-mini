/** @publicServerContract */
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreRepositories } from '../../dependencies/repository/firestore/repository.server.ts'

export async function firestoreRepositoryScope(subject: string, repositoryId: string) {
  return firestoreRepositories(adminFirestore()).actorAccess(repositoryId, subject)
}
