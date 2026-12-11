import { firestoreDiscussions as sourceFirestoreDiscussions } from '../../../../infrastructure/persistence/repository/firestore/discussions.server.ts'
import { firestoreRepositories } from './repository.server.ts'
import { readableMentions } from './readable-mentions.server.ts'
import { firestoreIssues } from './issue.server.ts'

/** Bind only the source dependencies required by the persistence adapter. */
export const firestoreDiscussions = sourceFirestoreDiscussions.bind(
  undefined,
  firestoreRepositories,
  readableMentions,
  firestoreIssues,
)
