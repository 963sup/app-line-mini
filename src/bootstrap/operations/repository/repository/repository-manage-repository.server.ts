import { manageRepository } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { isOrganizationId } from '../../../../contexts/governance/contracts/organization-public.api.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository-main.server.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import type { Principal } from '../../account/account-principal.server.ts'
import type * as v from 'valibot'
import type { manageRepositoryContract } from '../../../../contexts/collaboration/contracts/repository-manage-repository.contract.ts'
import { resolveResourceWriteOwner } from '../../iam/iam-resource-owner-access.server.ts'

type Management = v.InferOutput<typeof manageRepositoryContract.input>

/** Supply owner resolution and the source store. */
export function manageRepositoryForActor({ subject }: Principal, command: Management) {
  return manageRepository(subject, command, {
    isOrganizationId,
    resolveOwner: resolveResourceWriteOwner,
    store: () => firestoreRepositories(adminFirestore()),
  })
}
