import type {
  EvidenceReference,
  WriteEvidenceReference,
} from '../../ports/out/issue/manage-issue-evidence.ts'

export async function manageIssueEvidence(
  intent: EvidenceReference,
  canManage: boolean,
  write: WriteEvidenceReference,
) {
  if (!canManage) return { status: 'forbidden' } as const
  return (await write(intent)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
