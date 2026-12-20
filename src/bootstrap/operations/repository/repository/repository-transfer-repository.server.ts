import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { resolveResourceWriteOwner } from '../../iam/iam-resource-owner-access.server.ts'
import { authorizeRepositoryTransfer } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import type { TransferIntent } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository-main.server.ts'

export async function transferRepositoryForActor(actor: Principal, intent: TransferIntent) {
  return authorizeRepositoryTransfer(
    actor.subject,
    intent,
    resolveResourceWriteOwner,
    (request, source, destination) =>
      firestoreRepositories(adminFirestore()).transfer(request, source, destination),
  )
}
