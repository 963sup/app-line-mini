import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { confirmedReference } from '../domain/resource-information-reference.vo.ts'
import type { WorkReference } from '../domain/resource-information-reference.vo.ts'
import type { ReadRevision } from '../ports/outbound/resource-information-source.out-port.ts'

/** An authorized source lookup is required even for an existing reference. */
export async function resolveReference(ref: WorkReference, read: ReadRevision) {
  const current = await read(ref.assetId, ref.revision)
  return confirmedReference(ref, current)
}

/** The Repository transaction authorizes the Issue. Information verifies the exact version in that attempt. */
export async function resolveIssueEvidence(
  read: (
    attempt: TransactionScope,
    repositoryId: string,
    revisionId: string,
  ) => Promise<{ repositoryId: string; fileId: string } | undefined>,
  attempt: TransactionScope,
  repositoryId: string,
  { issueId, fileId, revisionId }: { issueId: string; fileId: string; revisionId: string },
) {
  const reference = await resolveReference(
    {
      source: 'Content',
      scope: { kind: 'Repository', id: repositoryId },
      assetId: fileId,
      revision: revisionId,
      workId: issueId,
      purpose: 'issue-evidence',
    },
    async (_, revision) => {
      const row = await read(attempt, repositoryId, revision)
      if (!row) return
      return {
        source: 'Content',
        scope: { kind: 'Repository', id: row.repositoryId },
        assetId: row.fileId,
        revision,
      }
    },
  )
  return reference !== undefined
}
