import type {
  IssueTraceIntent,
  WriteIssueTrace,
} from '../../ports/out/issue-trace/manage-issue-traces.ts'
export async function manageIssueTraces(
  intent: IssueTraceIntent,
  canManage: boolean,
  write: WriteIssueTrace,
) {
  if (!canManage) return { status: 'forbidden' } as const
  return (await write(intent)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
