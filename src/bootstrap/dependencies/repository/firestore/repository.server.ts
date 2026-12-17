import type { Firestore } from 'firebase-admin/firestore'
import { createFirestoreRepositories } from '../../../../infrastructure/persistence/repository/firestore/repository.server.ts'
import { hasRepositoryAnnouncements } from '../../../../infrastructure/persistence/repository/firestore/announcement-retention.server.ts'
import { contentFileReferences } from '../../../../infrastructure/persistence/resource/firestore/file-references.server.ts'
import {
  accountPublicProfileLabels,
  accountUserExists,
  matchesResourceOwnerSnapshot,
  publishAccountAccessChange,
  readAccountOwnership,
  readAccountsOwnership,
} from '../../../operations/account/collaboration.server.ts'
import {
  prepareRepositorySubscriptionRemoval,
  repositoryWatchers,
} from '../../../operations/repository/remove-repository-subscriptions.server.ts'
import { repositoryHasFinancialFacts } from '../../../../infrastructure/persistence/resource/firestore/expense-claim.server.ts'
import { prepareProjectRepositoryUnlink } from '../../../operations/project/repository-links.server.ts'

export type { RepositoryScope } from '../../../../infrastructure/persistence/repository/firestore/repository.server.ts'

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
    prepareRepositorySubscriptionRemoval,
    prepareProjectRepositoryUnlink,
    repositoryHasFinancialFacts,
    hasRepositoryContent: async (tx, id) =>
      (await contentFileReferences(db).hasRepositoryFiles(tx, id)) ||
      (await hasRepositoryAnnouncements(db, tx, id)),
  })
}
