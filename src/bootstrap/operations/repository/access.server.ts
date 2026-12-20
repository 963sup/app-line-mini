/** @publicServerContract */
import { readRepositoryOperationScope } from '../../../contexts/collaboration/contracts/repository-application.api.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreRepositories } from '../../dependencies/repository/firestore/repository.server.ts'

export async function firestoreRepositoryScope(subject: string, repositoryId: string) {
  return firestoreRepositories(adminFirestore()).actorAccess(repositoryId, subject)
}

/** Resolve the common locator for Repository Operations with a required expected subject.
 * The result is a snapshot, not authority to bypass the source operation or transaction.
 */
export async function resolveRepositoryOperationScope(
  actor: Principal,
  intent: { subject: string; repositoryId: string },
) {
  return readRepositoryOperationScope(actor.subject, intent, firestoreRepositoryScope)
}
