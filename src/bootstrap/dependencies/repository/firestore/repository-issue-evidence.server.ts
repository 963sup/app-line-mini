import { issueEvidenceWriter as sourceIssueEvidenceWriter } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-issue-evidence.server.ts'
import { firestoreRepositories } from './repository-main.server.ts'
import { readFileRevision } from '../../../../contexts/operations/adapters/outbound/persistence/resource/firestore/resource-file-references.server.ts'

import { resolveIssueEvidence } from '../../../../contexts/operations/contracts/resource-application.api.ts'

/** Bind only the source dependencies required by the persistence adapter. */
export const issueEvidenceWriter = sourceIssueEvidenceWriter.bind(
  undefined,
  firestoreRepositories,
  resolveIssueEvidence.bind(undefined, readFileRevision),
)
