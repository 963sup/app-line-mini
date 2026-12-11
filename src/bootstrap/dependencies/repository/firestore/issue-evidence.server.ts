import type { Firestore } from 'firebase-admin/firestore'
import { issueEvidenceWriter as sourceIssueEvidenceWriter } from '../../../../infrastructure/persistence/repository/firestore/issue-evidence.server.ts'
import { firestoreRepositories } from './repository.server.ts'
import { firestoreFiles } from '../../content/firestore/files.server.ts'

/** Bind only the source dependencies required by the persistence adapter. */
export const issueEvidenceWriter = sourceIssueEvidenceWriter.bind(
  undefined,
  firestoreRepositories,
  (db: Firestore) => firestoreFiles(db).revision,
)
