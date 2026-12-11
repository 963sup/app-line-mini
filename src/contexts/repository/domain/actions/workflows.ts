import { snapshotWorkflow, type ManualRun } from './manual-workflow.ts'
import type { IssueClosed } from '../issue/issue.ts'

const issueClosureWorkflowId = 'record-issue-closure'
// Only user-facing workflows belong in the Actions directory.
export type WorkflowId = string
export const repositoryWorkflows: readonly { id: WorkflowId; name: string }[] = [
  { id: snapshotWorkflow, name: 'Snapshot inventory' },
]

export function findWorkflow(value: unknown) {
  return repositoryWorkflows.find((workflow) => workflow.id === value)
}

export type WorkflowRun = ManualRun | ClosureRun
export type ClosureRun = {
  trigger: IssueClosed
  workflow: WorkflowId
  workflowVersion: 1
  startedAt?: number
  conclusion: 'success'
  result: 'recorded' | 'earned' | 'already-earned' | 'not-applicable'
}

/** Keeps the recorded outcome for this Repository workflow independent of other subscribers. */
export function issueClosureRun(trigger: IssueClosed, startedAt?: number): ClosureRun {
  return {
    trigger,
    ...(startedAt === undefined ? {} : { startedAt }),
    workflow: issueClosureWorkflowId,
    workflowVersion: 1,
    conclusion: 'success',
    result: 'recorded',
  }
}

export function visibleWorkflowIds(directory: readonly { id: string }[], workflow?: string) {
  return directory.filter(({ id }) => workflow === undefined || workflow === id).map(({ id }) => id)
}
