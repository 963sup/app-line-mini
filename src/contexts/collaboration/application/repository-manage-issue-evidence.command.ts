import type {
  EvidenceReference,
  WriteEvidenceReference,
} from '../ports/outbound/repository-manage-issue-evidence.out-port.ts'

export async function manageIssueEvidence(
  intent: EvidenceReference,
  canManage: boolean,
  write: WriteEvidenceReference,
) {
  if (!canManage) return { status: 'forbidden' } as const
  const { action, issueId, fileId, revisionId } = intent
  return (await write({ action, issueId, fileId, revisionId }))
    ? ({ status: 'ok' } as const)
    : ({ status: 'conflict' } as const)
}
