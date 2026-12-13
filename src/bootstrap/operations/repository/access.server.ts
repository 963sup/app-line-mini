/** @publicServerContract */
import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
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
  if (!matchesRequiredSubject(actor.subject, intent.subject))
    return { status: 'forbidden' } as const
  const access = await firestoreRepositoryScope(actor.subject, intent.repositoryId)
  if (!access) return { status: 'not-found' } as const
  const { ownerId, ownerVersion, ownerGeneration, canManage, canMaintain, archived } = access
  return {
    status: 'ok',
    canManage,
    canMaintain,
    archived,
    scope: {
      repositoryId: intent.repositoryId,
      subject: actor.subject,
      ownerId,
      ownerVersion,
      ownerGeneration,
    },
  } as const
}
