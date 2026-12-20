/** @publicServerContract */
import type { RepositoryRole } from '../../../contexts/collaboration/contracts/repository-public.api.ts'
import { applyInvitationGrant } from '../../../contexts/collaboration/contracts/repository-application.api.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { repositoryInvitationAccess } from '../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-main.server.ts'
import { firestoreRepositories } from '../../dependencies/repository/firestore/repository-main.server.ts'

export { permitsDirectRole } from '../../../contexts/collaboration/contracts/repository-application.api.ts'
export { repositoryDirectCollaborators } from '../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-main.server.ts'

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
