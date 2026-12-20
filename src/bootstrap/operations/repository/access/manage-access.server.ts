import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { manageRepositoryAccess } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import type { NamedAccessCommand } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreRepositoryAccess } from '../../../dependencies/repository/firestore/access.server.ts'

import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import type { OrganizationAccessRequest } from '../../../../contexts/collaboration/contracts/repository-manage-access-input.schema.ts'

export async function manageAccessForActor(
  { subject }: Principal,
  input: NamedAccessCommand | OrganizationAccessRequest,
) {
  return manageRepositoryAccess(subject, input, {
    named: (actor, command) => firestoreRepositories(adminFirestore()).namedAccess(actor, command),
    organization: (actor, owner) => firestoreRepositoryAccess(adminFirestore(), actor, owner),
  })
}
