import { prepareRepositoryRemoval } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import type { Firestore } from 'firebase-admin/firestore'
import { createFirestoreRepositories } from '../../../../infrastructure/persistence/repository/firestore/repository-main.server.ts'
import { hasRepositoryAnnouncements } from '../../../../infrastructure/persistence/repository/firestore/repository-announcement-retention.server.ts'
import { hasRepositoryFiles } from '../../../../infrastructure/persistence/resource/firestore/resource-file-references.server.ts'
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
import { repositoryHasFinancialFacts } from '../../../../infrastructure/persistence/resource/firestore/resource-expense-claim.server.ts'
import { prepareProjectRepositoryUnlink } from '../../../operations/project/project-repository-links.server.ts'

export type { RepositoryScope } from '../../../../infrastructure/persistence/repository/firestore/repository-main.server.ts'

/** Bind source-owned capabilities to the Repository adapter without holding facts or transaction state. */
export function firestoreRepositories(db: Firestore) {
  return createFirestoreRepositories(db, {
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
