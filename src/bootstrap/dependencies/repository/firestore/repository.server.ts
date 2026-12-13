import type { Firestore } from 'firebase-admin/firestore'
import { createFirestoreRepositories } from '../../../../infrastructure/persistence/repository/firestore/repository.server.ts'
import { contentFileReferences } from '../../../../infrastructure/persistence/content/firestore/file-references.server.ts'
import {
  readAccountOwnership,
  readAccountsOwnership,
  matchesResourceOwnerSnapshot,
  accountUserExists,
  accountPublicProfileLabels,
  publishAccountAccessChange,
} from '../../../operations/account/collaboration.server.ts'
import {
  prepareRepositorySubscriptionRemoval,
  repositoryWatchers,
} from '../../../operations/notification/remove-repository-subscriptions.server.ts'
import { repositoryHasFinancialFacts } from '../../../../infrastructure/persistence/finance/firestore/expense-claim.server.ts'
import { repositoryHasSchedule } from '../../../../infrastructure/persistence/schedule/firestore/appointment.server.ts'
import { repositoryHasContracts } from '../../../operations/contract/repository-dependencies.server.ts'
import { prepareProjectRepositoryUnlink } from '../../../operations/project/repository-links.server.ts'

export type {
  RepositoryDocument,
  RepositoryScope,
} from '../../../../infrastructure/persistence/repository/firestore/repository.server.ts'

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
    repositoryHasContracts,
    repositoryHasFinancialFacts,
    repositoryHasSchedule,
    hasRepositoryContent: contentFileReferences(db).hasRepositoryContent,
  })
}
