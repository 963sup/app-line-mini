import { actionWindow } from '../domain/repository-actions-run-metrics.service.ts'
import {
  repositoryWorkflows,
  visibleWorkflowIds,
} from '../domain/repository-actions-workflows.aggregate.ts'
import type {
  CountActionRuns,
  LoadActionRuns,
} from '../ports/outbound/repository-read-action-runs.out-port.ts'

export async function readActionRuns(
  subject: string,
  {
    ownerId,
    repositoryId,
    runId,
    workflow,
    actorId,
    head_sha,
    checkSuiteId,
    status,
    branch,
    event,
    created,
    page = 1,
    per_page = 30,
  }: {
    ownerId: string
    repositoryId: string
    runId: string | null
    workflow?: string
    actorId?: string | null
    head_sha?: string
    checkSuiteId?: string
    status?: string
    branch?: string
    event?: string
    created?: { from: number; until: number }
    page?: number
    per_page?: number
  },
  load: LoadActionRuns,
) {
  const workflows = visibleWorkflowIds(repositoryWorkflows, workflow)
  const result = await load(subject, {
    ownerId,
    repositoryId,
    runId,
    workflows,
    ...(actorId !== undefined && { actorId }),
    ...(head_sha && { headSha: head_sha }),
    ...(checkSuiteId !== undefined && { checkSuiteId }),
    ...(status && { status }),
    ...(branch && { branch }),
    ...(created && { created }),
    ...(event && { event }),
    offset: (page - 1) * per_page,
    limit: per_page,
  })
  if (!result) return { status: 'not-found' } as const
  // Direct lookups may return an internal receipt. Apply the same public boundary to both views.
  const visible = result.runs.flatMap((run) =>
    'attempts' in run && workflows.includes(run.workflow)
      ? [
          {
            ...run,
            attempts: run.attempts.map(({ jobs, ...attempt }) => ({
              ...attempt,
              ...(jobs && {
                jobs: jobs.map((job) => ({ ...job, needs: [...job.needs], steps: [...job.steps] })),
              }),
            })),
          },
        ]
      : [],
  )
  if (visible.length !== result.runs.length || (runId && !visible.length))
    return { status: 'not-found' } as const
  return { status: 'ok', runs: visible, total: result.total } as const
}

/** Usage includes the visible workflow catalogue only. Internal receipts have separate metrics. */
export function readActionsUsage(
  subject: string,
  repositoryId: string,
  count: CountActionRuns,
  now: number,
) {
  return count(subject, repositoryId, visibleWorkflowIds(repositoryWorkflows), actionWindow(now))
}
