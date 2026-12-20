import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { readFirestoreSnapshot } from '../../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { ownershipInScope } from '../../../../infrastructure/persistence/organization/firestore/ownership.server.ts'
import { firestoreSlugs } from '../../../../infrastructure/persistence/organization/firestore/slug.server.ts'
import { firestoreUsernames } from '../../../../infrastructure/persistence/organization/firestore/username.server.ts'
import { readAddressSummary } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import { repositoryReader } from '../../../../infrastructure/persistence/repository/firestore/repository.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'

export function publicAccountSummary(
  input: { accountId: string } | { enterprise: string } | { username: string; slug?: string },
  db = adminFirestore(),
) {
  return readFirestoreSnapshot(db, (scope) =>
    readAddressSummary(input, {
      names: firestoreUsernames(scope),
      slugs: firestoreSlugs(scope),
      readAccount: ownershipInScope(scope).read,
      repository: repositoryReader(scope, firestoreRepositories).publicSummarySource,
    }),
  )
}
