import type { ActionWindow } from '../../domain/repository-actions-run-metrics.service.ts'
import type { WorkflowRun } from '../../domain/repository-actions-workflows.aggregate.ts'

export type LoadActionRuns = (
  subject: string,
  query: {
    ownerId: string
    repositoryId: string
    runId: string | null
    actorId?: string | null
    headSha?: string
    checkSuiteId?: string
    status?: string
    branch?: string
    event?: string
    created?: { from: number; until: number }
    workflows: Array<string>
    offset: number
    limit: number
  },
) => Promise<{ runs: Array<WorkflowRun>; total: number } | undefined>

/** Count only visible workflows within [from, until), after checking current read access. */
export type CountActionRuns = (
  subject: string,
  repositoryId: string,
  workflows: ReadonlyArray<string>,
  window: ActionWindow,
) => Promise<{ status: 'ok'; count: number } | { status: 'not-found' | 'no-workflows' }>
