/** @publicServerContract */
import type { RepositoryRole } from '../../../contexts/collaboration/repository/contracts/index.ts'
import { applyInvitationGrant } from '../../../contexts/collaboration/repository/contracts/application.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { repositoryInvitationAccess } from '../../../infrastructure/persistence/repository/firestore/repository.server.ts'
import { firestoreRepositories } from '../../dependencies/repository/firestore/repository.server.ts'

export { permitsDirectRole } from '../../../contexts/collaboration/repository/contracts/application.ts'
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
  return applyInvitationGrant(
    actor,
    { ownerId, repositoryId, uid, version, role },
    (inviter, command) =>
      repositoryInvitationAccess(firestoreRepositories, scope, inviter, command),
  )
}
