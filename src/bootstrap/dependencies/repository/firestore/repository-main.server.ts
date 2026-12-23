import { currentOwnerLogin } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import { firestoreUsernames } from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-username.server.ts'
import type { AdminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { prepareRepositoryRemoval } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { createFirestoreRepositories } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-main.server.ts'
import { hasRepositoryAnnouncements } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-announcement-retention.server.ts'
import { hasRepositoryFiles } from '../../../../contexts/operations/adapters/outbound/persistence/resource/firestore/resource-file-references.server.ts'
import {
  accountPublicProfileLabels,
  accountUserExists,
  matchesResourceOwnerSnapshot,
  publishAccountAccessChange,
  readAccountOwnership,
  readAccountsOwnership,
} from '../../../operations/account/account-collaboration.server.ts'
import {
  prepareRepositorySubscriptionRemoval,
  repositoryWatchers,
} from '../../../operations/repository/repository-remove-repository-subscriptions.server.ts'
import { repositoryHasFinancialFacts } from '../../../../contexts/operations/adapters/outbound/persistence/resource/firestore/resource-expense-claim.server.ts'
import { prepareRepositoryUnlink as prepareProjectRepositoryUnlink } from '../../../../contexts/collaboration/adapters/outbound/persistence/project/firestore/project-repository-links.server.ts'

export type { RepositoryScope } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-main.server.ts'

/** Bind source-owned capabilities to the Repository adapter without holding facts or transaction state. */
export function firestoreRepositories(db: AdminFirestore) {
  return createFirestoreRepositories(db, {
    ownerLogin: (scope, owner) => currentOwnerLogin(owner, firestoreUsernames(scope)),
    readAccountOwnership,
    readAccountsOwnership,
    matchesResourceOwnerSnapshot,
    accountUserExists,
    accountPublicProfileLabels,
    publishAccountAccessChange,
    repositoryWatchers,
    prepareProjectRepositoryUnlink,
    prepareRepositoryRemoval: (scope, id) =>
      prepareRepositoryRemoval(scope, id, {
        prepareRepositorySubscriptionRemoval,
        prepareProjectRepositoryUnlink,
        repositoryHasFinancialFacts,
        hasRepositoryFiles,
        hasRepositoryAnnouncements,
      }),
  })
}
