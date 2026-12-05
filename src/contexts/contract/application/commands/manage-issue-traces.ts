import type { IssueTraceIntent, WriteIssueTrace } from '../ports/out/manage-issue-traces.ts'
export async function execute(
  intent: IssueTraceIntent,
  canManage: boolean,
  write: WriteIssueTrace,
) {
  if (!canManage) return { status: 'forbidden' } as const
  return (await write(intent)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
