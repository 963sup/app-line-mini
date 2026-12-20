import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { operateAccountSlug } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import type { SlugInput } from '../../../../contexts/governance/contracts/organization-slugs-input.schema.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { firestoreUsernames } from '../../../../infrastructure/persistence/organization/firestore/organization-username.server.ts'
import { firestoreSlugs } from '../../../../infrastructure/persistence/organization/firestore/organization-slug.server.ts'
import { repositoryReader } from '../../../../infrastructure/persistence/repository/firestore/repository-main.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository-main.server.ts'
import { ownershipInScope } from '../../../../infrastructure/persistence/organization/firestore/organization-ownership.server.ts'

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
      permission: repositoryReader(scope, firestoreRepositories).permission,
    }),
  })
}
