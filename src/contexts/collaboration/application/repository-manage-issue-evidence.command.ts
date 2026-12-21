import { commitAuthorized } from '../../../core/operation/operation-authorized-write.core.ts'
import type {
  EvidenceReference,
  WriteEvidenceReference,
} from '../ports/outbound/repository-manage-issue-evidence.out-port.ts'

export async function manageIssueEvidence(
  intent: EvidenceReference,
  canManage: boolean,
  write: WriteEvidenceReference,
) {
  return commitAuthorized(intent, canManage, ({ action, issueId, fileId, revisionId }) =>
    write({ action, issueId, fileId, revisionId }),
  )
}
