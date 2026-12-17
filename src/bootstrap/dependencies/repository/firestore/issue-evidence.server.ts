import { issueEvidenceWriter as sourceIssueEvidenceWriter } from '../../../../infrastructure/persistence/repository/firestore/issue-evidence.server.ts'
import { firestoreRepositories } from './repository.server.ts'
import { readFileRevision } from '../../../../infrastructure/persistence/resource/firestore/file-references.server.ts'

import { resolveReference } from '../../../../contexts/resource/contracts/application.ts'

/** Bind only the source dependencies required by the persistence adapter. */
export const issueEvidenceWriter = sourceIssueEvidenceWriter.bind(
  undefined,
  firestoreRepositories,
  async (attempt, repositoryId, { issueId, fileId, revisionId }) => {
    const ref = await resolveReference(
      {
        source: 'Content',
        scope: { kind: 'Repository', id: repositoryId },
        assetId: fileId,
        revision: revisionId,
        workId: issueId,
        purpose: 'issue-evidence',
      },
      async (_, revision) => {
        const row = await readFileRevision(attempt, repositoryId, revision)
        if (!row) return
        return {
          source: 'Content',
          scope: { kind: 'Repository', id: row.repositoryId },
          assetId: row.fileId,
          revision,
        }
      },
    )
    return ref !== undefined
  },
)
