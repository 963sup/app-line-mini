import { manageRepository } from '../../../../contexts/collaboration/repository/contracts/application.ts'
import { isOrganizationId } from '../../../../contexts/governance/organization/contracts/index.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import type { Principal } from '../../account/principal.server.ts'
import type * as v from 'valibot'
import type { manageRepositoryContract } from '../../../../contexts/collaboration/repository/contracts/operations/repository/manage-repository.contract.ts'
import { resolveResourceWriteOwner } from '../../iam/resource-owner-access.server.ts'

type Management = v.InferOutput<typeof manageRepositoryContract.input>

/** Supply owner resolution and the source store. */
export function manageRepositoryForActor({ subject }: Principal, command: Management) {
  return manageRepository(subject, command, {
    isOrganizationId,
    resolveOwner: resolveResourceWriteOwner,
    store: () => firestoreRepositories(adminFirestore()),
  })
}
