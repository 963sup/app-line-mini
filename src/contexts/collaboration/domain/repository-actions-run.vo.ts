import { snapshotWorkflow } from './repository-actions-automations.service.ts'
/** Definition version pinned independently of trigger configuration revisions. */
export const workflowVersion = 1
export type WorkflowVersion = typeof workflowVersion
export type WorkflowState = 'active' | 'disabled_manually'
/** Interpret the persisted enable switch without inventing additional lifecycle states. */
export function workflowState(enabled: boolean): WorkflowState {
  return enabled ? 'active' : 'disabled_manually'
}
export type WorkflowRunNumber = number
export type WorkflowRunAttempt = number
export const runStatuses = ['queued', 'completed'] as const
export const conclusions = ['success', 'failure', 'cancelled'] as const
export type WorkflowRunStatus = (typeof runStatuses)[number]
export type WorkflowConclusion = (typeof conclusions)[number]
/** Reject invalid or exhausted sequence counters instead of reusing an identifier. */
export function nextRunNumber(last: unknown): WorkflowRunNumber | undefined {
  return typeof last === 'number' &&
    Number.isSafeInteger(last) &&
    last >= 0 &&
    last < Number.MAX_SAFE_INTEGER
    ? last + 1
    : undefined
}
/** Only the last attempt can be open. The run mirrors its terminal outcome. */
export function validRunHistory(run: {
  workflowVersion: number
  workflow: string
  runNumber: number
  conclusion: WorkflowConclusion | null
  attempts: ReadonlyArray<{
    number: number
    status: string
    conclusion?: WorkflowConclusion
    completedAt?: number
  }>
}) {
  const { attempts, runNumber } = run
  return (
    run.workflowVersion === workflowVersion &&
    run.workflow === snapshotWorkflow &&
    Number.isSafeInteger(runNumber) &&
    runNumber > 0 &&
    attempts.length > 0 &&
    attempts.length <= 10 &&
    attempts.every(
      (a, i) =>
        a.number === i + 1 &&
        (a.status === 'queued'
          ? i === attempts.length - 1 && a.conclusion === undefined && a.completedAt === undefined
          : a.status === 'completed' &&
            a.conclusion !== undefined &&
            conclusions.includes(a.conclusion) &&
            Number.isSafeInteger(a.completedAt)),
    ) &&
    (attempts.at(-1)?.conclusion ?? null) === run.conclusion
  )
}
