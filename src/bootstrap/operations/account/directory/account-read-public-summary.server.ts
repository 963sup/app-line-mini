import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { readFirestoreSnapshot } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { ownershipInScope } from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-ownership.server.ts'
import { firestoreSlugs } from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-slug.server.ts'
import { firestoreUsernames } from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-username.server.ts'
import { readAddressSummary } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import { repositoryReader } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-main.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository-main.server.ts'

export function publicAccountSummary(
  input: { accountId: string } | { enterprise: string } | { username: string; slug?: string },
  db = adminFirestore(),
) {
  return readFirestoreSnapshot(db, (scope) =>
    readAddressSummary(input, {
      names: firestoreUsernames(scope),
      slugs: firestoreSlugs(scope),
      readAccount: ownershipInScope(scope).read,
      byName: repositoryReader(scope, firestoreRepositories).byName,
      repository: repositoryReader(scope, firestoreRepositories).publicSummarySource,
    }),
  )
}
