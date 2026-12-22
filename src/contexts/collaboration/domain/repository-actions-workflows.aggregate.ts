import type { ManualRun } from './repository-actions-manual-workflow.policy.ts'
import type { IssueClosed } from './repository-issue.aggregate.ts'
import {
  internalClosureWorkflow,
  publicWorkflows,
} from './repository-actions-automations.service.ts'
// Only user-facing workflows belong in the Actions directory.
export type WorkflowId = (typeof publicWorkflows)[number]['id']
export const repositoryWorkflows: ReadonlyArray<{ id: WorkflowId; name: string }> = publicWorkflows

export function findWorkflow(value: unknown) {
  return repositoryWorkflows.find((workflow) => workflow.id === value)
}

export type WorkflowRun = ManualRun | ClosureRun
export type ClosureRun = Readonly<{
  trigger: IssueClosed
  workflow: typeof internalClosureWorkflow
  workflowVersion: 1
  startedAt?: number
  conclusion: 'success'
  result: 'recorded' | 'earned' | 'already-earned' | 'not-applicable'
}>

/** Keeps the recorded outcome for this Repository workflow independent of other subscribers. */
export function issueClosureRun(trigger: IssueClosed, startedAt?: number): ClosureRun {
  return {
    trigger,
    ...(startedAt === undefined ? {} : { startedAt }),
    workflow: internalClosureWorkflow,
    workflowVersion: 1,
    conclusion: 'success',
    result: 'recorded',
  }
}

export function visibleWorkflowIds(directory: ReadonlyArray<{ id: string }>, workflow?: string) {
  return directory.filter(({ id }) => workflow === undefined || workflow === id).map(({ id }) => id)
}
