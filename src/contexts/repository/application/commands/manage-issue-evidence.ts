import type {
  EvidenceReference,
  WriteEvidenceReference,
} from '../ports/out/manage-issue-evidence.ts'
export async function execute(
  intent: EvidenceReference,
  canManage: boolean,
  write: WriteEvidenceReference,
) {
  if (!canManage) return { status: 'forbidden' } as const
  return (await write(intent)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
