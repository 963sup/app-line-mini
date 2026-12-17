/** @publicServerContract */
import type { RepositoryRole } from '../../../contexts/iam/contracts/index.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { repositoryInvitationAccess } from '../../../infrastructure/persistence/repository/firestore/repository.server.ts'
import { firestoreRepositories } from '../../dependencies/repository/firestore/repository.server.ts'

export { repositoryDirectCollaborators } from '../../../infrastructure/persistence/repository/firestore/repository.server.ts'

export function inspectInvitationRepository(
  scope: TransactionScope,
  actor: string,
  ownerId: string,
  repositoryId: string,
) {
  return repositoryInvitationAccess(firestoreRepositories, scope, actor, {
    action: 'inspect-direct',
    ownerId,
    repositoryId,
  })
}
export function acceptRepositoryInvitation(
  scope: TransactionScope,
  actor: string,
  ownerId: string,
  repositoryId: string,
  uid: string,
  version: number,
  role?: RepositoryRole,
) {
  return repositoryInvitationAccess(firestoreRepositories, scope, actor, {
    ...(role ? { action: 'set-role' as const, role } : { action: 'grant-direct' as const }),
    ownerId,
    repositoryId,
    uid,
    version,
  })
}
