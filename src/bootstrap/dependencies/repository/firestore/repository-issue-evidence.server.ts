import { issueEvidenceWriter as sourceIssueEvidenceWriter } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-issue-evidence.server.ts'
import { firestoreRepositories } from './repository-main.server.ts'
import { contentFileRevisionExists } from '../../../../contexts/operations/adapters/outbound/persistence/resource/firestore/resource-file-references.server.ts'

/** Bind only the source dependencies required by the persistence adapter. */
export const issueEvidenceWriter = sourceIssueEvidenceWriter.bind(
  undefined,
  firestoreRepositories,
  contentFileRevisionExists,
)
