import { isAttemptTime } from './repository-actions-attempt-timing.vo.ts'
/** Definition version pinned independently of trigger configuration revisions. */
export type WorkflowVersion = number
export type WorkflowState = 'active' | 'disabled_manually'
/** Interpret the persisted enable switch without inventing additional lifecycle states. */
export function workflowState(enabled: boolean): WorkflowState {
  return enabled ? 'active' : 'disabled_manually'
}
export type WorkflowRunNumber = number
export type WorkflowRunAttempt = number
export const runStatuses = ['queued', 'in_progress', 'waiting', 'completed'] as const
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
    queuedAt: number
    changedAt?: number
    startedAt?: number
    artifact?: unknown
    conclusion?: WorkflowConclusion
    completedAt?: number
  }>
}) {
  const { attempts, runNumber } = run
  return (
    Number.isSafeInteger(run.workflowVersion) &&
    run.workflowVersion > 0 &&
    run.workflow.length > 0 &&
    Number.isSafeInteger(runNumber) &&
    runNumber > 0 &&
    attempts.length > 0 &&
    attempts.length <= 10 &&
    attempts.every((a, i) => {
      if (
        a.number !== i + 1 ||
        !isAttemptTime(a.queuedAt) ||
        !Number.isSafeInteger(a.queuedAt) ||
        (i > 0 && a.queuedAt < (attempts[i - 1].completedAt ?? Infinity))
      )
        return false
      if (
        a.startedAt !== undefined &&
        (!isAttemptTime(a.startedAt) ||
          !Number.isSafeInteger(a.startedAt) ||
          a.startedAt < a.queuedAt)
      )
        return false
      if (
        a.changedAt !== undefined &&
        (!isAttemptTime(a.changedAt) ||
          !Number.isSafeInteger(a.changedAt) ||
          a.startedAt === undefined ||
          a.changedAt < a.startedAt)
      )
        return false
      if (a.status === 'completed')
        return (
          a.conclusion !== undefined &&
          conclusions.includes(a.conclusion) &&
          isAttemptTime(a.completedAt) &&
          Number.isSafeInteger(a.completedAt) &&
          a.completedAt >= (a.changedAt ?? a.startedAt ?? a.queuedAt) &&
          (a.conclusion === 'success'
            ? a.startedAt !== undefined && a.artifact !== undefined
            : a.artifact === undefined)
        )
      if (
        i !== attempts.length - 1 ||
        a.completedAt !== undefined ||
        a.conclusion !== undefined ||
        a.artifact !== undefined
      )
        return false
      return a.status === 'queued'
        ? a.startedAt === undefined
        : (a.status === 'in_progress' || a.status === 'waiting') && a.startedAt !== undefined
    }) &&
    (attempts.at(-1)?.conclusion ?? null) === run.conclusion
  )
}
