import type { Principal } from '../../../../core/identity/principal.ts'
import { operateAccountSlug } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import type { SlugInput } from '../../../../contexts/governance/contracts/organization-slugs-input.schema.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { firestoreUsernames } from '../../../../infrastructure/persistence/organization/firestore/username.server.ts'
import { firestoreSlugs } from '../../../../infrastructure/persistence/organization/firestore/slug.server.ts'
import { repositoryReader } from '../../../../infrastructure/persistence/repository/firestore/repository.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import { ownershipInScope } from '../../../../infrastructure/persistence/organization/firestore/ownership.server.ts'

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
