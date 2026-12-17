import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/index.server.ts'
import {
  grantTeamAccess,
  readAccessPolicy,
  revokeTeamAccess,
  setBasePermission,
} from '../../../../contexts/repository/contracts/application.ts'
import type { NamedAccessCommand } from '../../../../contexts/repository/contracts/application.ts'
import { firestoreRepositoryAccess } from '../../../dependencies/repository/firestore/access.server.ts'

import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import type { OrganizationAccessRequest } from '../../../../contexts/repository/contracts/operations/access/manage-access.input.ts'

export async function manageAccessForActor(
  { subject }: Principal,
  input: NamedAccessCommand | OrganizationAccessRequest,
) {
  if ('ownerId' in input) return firestoreRepositories(adminFirestore()).namedAccess(subject, input)
  const store = firestoreRepositoryAccess(adminFirestore(), subject, input.organizationId)
  switch (input.action) {
    case 'inspect':
      return readAccessPolicy(input.repositoryId, store)
    case 'set-base':
      return setBasePermission(input, store)
    case 'grant':
      return grantTeamAccess(input, store)
    case 'revoke':
      return revokeTeamAccess(input, store)
  }
}
