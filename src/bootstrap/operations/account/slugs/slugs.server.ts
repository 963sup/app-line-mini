import type { Principal } from '../../../../core/identity/principal.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { accessAccountSlug } from '../../../../contexts/iam/contracts/application.ts'
import type { SlugInput } from '../../../../contexts/iam/contracts/operations/slugs/slugs.input.ts'
import {
  adminFirestore,
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../../infrastructure/index.server.ts'
import { firestoreUsernames } from '../../../../infrastructure/persistence/iam/firestore/username.server.ts'
import { firestoreSlugs } from '../../../../infrastructure/persistence/iam/firestore/slug.server.ts'
import { repositoryReader } from '../../../../infrastructure/persistence/repository/firestore/repository.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import { readAccountOwnership } from '../collaboration.server.ts'

export async function slugsForActor(
  { subject }: Principal,
  input: SlugInput,
  db = adminFirestore(),
) {
  if (subject !== input.subject) return { status: 'forbidden' } as const
  const attempt = (scope: TransactionScope) =>
    accessAccountSlug(subject, input, {
      names: firestoreUsernames(scope),
      store: firestoreSlugs(scope),
      readAccount: (id) => readAccountOwnership(id, scope),
      permission: repositoryReader(scope, firestoreRepositories).permission,
    })
  return input.action === 'change'
    ? firestoreUnitOfWork(db).run(attempt)
    : readFirestoreSnapshot(db, attempt)
}
