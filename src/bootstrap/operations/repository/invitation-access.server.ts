/** @publicServerContract */
import type { RepositoryRole } from '../../../contexts/iam/contracts/index.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import { firestoreRepositories } from '../../dependencies/repository/firestore/repository.server.ts'
export function inspectInvitationRepository(
  scope: TransactionScope,
  actor: string,
  ownerId: string,
  repositoryId: string,
) {
  const { db, transaction } = firestoreTransaction(scope)
  return firestoreRepositories(db).namedAccessWith(transaction, actor, {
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
  const { db, transaction } = firestoreTransaction(scope)
  return firestoreRepositories(db).namedAccessWith(transaction, actor, {
    ...(role ? { action: 'set-role' as const, role } : { action: 'grant-direct' as const }),
    ownerId,
    repositoryId,
    uid,
    version,
  })
}
export function repositoryDirectCollaborators(scope: TransactionScope, ownerId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  return firestoreRepositories(db).directCollaboratorsByRepository(transaction, ownerId)
}
