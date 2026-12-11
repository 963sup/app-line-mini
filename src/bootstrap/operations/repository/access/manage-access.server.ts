import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import {
  manageAccess,
  type ManageRepositoryAccessCommand,
} from '../../../../contexts/repository/contracts/application.ts'
import { firestoreRepositoryAccess } from '../../../dependencies/repository/firestore/access.server.ts'

import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import type { NamedAccessCommand } from '../../../../contexts/repository/contracts/application.ts'

export async function manageAccessForActor(
  { subject }: Principal,
  input: NamedAccessCommand | (ManageRepositoryAccessCommand & { organizationId: string }),
) {
  if ('ownerId' in input) return firestoreRepositories(adminFirestore()).namedAccess(subject, input)
  return manageAccess(
    input,
    firestoreRepositoryAccess(adminFirestore(), subject, input.organizationId),
  )
}
