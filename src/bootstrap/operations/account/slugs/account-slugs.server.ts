import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { operateAccountSlug } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import type { SlugInput } from '../../../../contexts/governance/contracts/organization-slugs-input.schema.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { firestoreUsernames } from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-username.server.ts'
import { firestoreSlugs } from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-slug.server.ts'
import { repositoryReader } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-main.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository-main.server.ts'
import { ownershipInScope } from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-ownership.server.ts'

export async function slugsForActor(
  { subject }: Principal,
  input: SlugInput,
  db = adminFirestore(),
) {
  return operateAccountSlug(subject, input, {
    work: firestoreUnitOfWork(db),
    snapshot: (work) => readFirestoreSnapshot(db, work),
    sources: (scope) => ({
      names: firestoreUsernames(scope),
      store: firestoreSlugs(scope),
      readAccount: ownershipInScope(scope).read,
      repositoryName: async (id) =>
        (await repositoryReader(scope, firestoreRepositories).publicSummarySource(id))?.name,
      byName: repositoryReader(scope, firestoreRepositories).byName,
      permission: repositoryReader(scope, firestoreRepositories).permission,
    }),
  })
}
