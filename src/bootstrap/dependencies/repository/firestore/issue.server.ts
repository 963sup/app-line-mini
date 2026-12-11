import { firestoreIssues as sourceFirestoreIssues } from '../../../../infrastructure/persistence/repository/firestore/issue.server.ts'
import { firestoreRepositories } from './repository.server.ts'
import { accountUserExists } from '../../../operations/account/collaboration.server.ts'
import { contentFileReferences } from '../../../../infrastructure/persistence/content/firestore/file-references.server.ts'
import { readableMentions } from './readable-mentions.server.ts'
import { firestoreClassifications } from './classifications.server.ts'

/** Bind only the source dependencies required by the persistence adapter. */
export const firestoreIssues = sourceFirestoreIssues.bind(
  undefined,
  firestoreRepositories,
  accountUserExists,
  (db: import('firebase-admin/firestore').Firestore) => contentFileReferences(db).revision,
  readableMentions,
  firestoreClassifications,
)
