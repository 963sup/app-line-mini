import { issueEvidenceWriter as sourceIssueEvidenceWriter } from '../../../../infrastructure/persistence/repository/firestore/issue-evidence.server.ts'
import { firestoreRepositories } from './repository.server.ts'
import { readFileRevision } from '../../../../infrastructure/persistence/resource/firestore/file-references.server.ts'

import { resolveIssueEvidence } from '../../../../contexts/operations/contracts/resource-application.api.ts'

/** Bind only the source dependencies required by the persistence adapter. */
export const issueEvidenceWriter = sourceIssueEvidenceWriter.bind(
  undefined,
  firestoreRepositories,
  resolveIssueEvidence.bind(undefined, readFileRevision),
)
