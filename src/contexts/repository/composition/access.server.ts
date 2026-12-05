/** @publicServerContract */
import { workspaceAccess } from '../../../composition/workspace-access.server.ts'
import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreRepositories } from '../adapters/out/firestore-repository.server.ts'

export async function firestoreRepositoryScope(subject: string, repositoryId: string) {
  const owner = await firestoreRepositories(identityFirestore()).readableOwner(repositoryId, subject)
  return owner ? workspaceAccess(subject, owner) : undefined
}
