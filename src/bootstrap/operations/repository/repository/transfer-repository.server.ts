import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { resolveResourceWriteOwner } from '../../iam/resource-owner-access.server.ts'
import { authorizeRepositoryTransfer } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import type { TransferIntent } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'

export async function transferRepositoryForActor(actor: Principal, intent: TransferIntent) {
  return authorizeRepositoryTransfer(
    actor.subject,
    intent,
    resolveResourceWriteOwner,
    (request, source, destination) =>
      firestoreRepositories(adminFirestore()).transfer(request, source, destination),
  )
}
