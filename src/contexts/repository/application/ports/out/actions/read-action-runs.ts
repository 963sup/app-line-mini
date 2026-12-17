import type { ActionWindow } from '../../../../domain/actions/run-metrics.ts'
import type { WorkflowRun } from '../../../../domain/actions/workflows.ts'

export type LoadActionRuns = (
  subject: string,
  query: { ownerId: string; repositoryId: string; runId: string | null; workflows: Array<string> },
) => Promise<Array<WorkflowRun> | undefined>

/** Count only visible workflows within [from, until), after checking current read access. */
export type CountActionRuns = (
  subject: string,
  repositoryId: string,
  workflows: ReadonlyArray<string>,
  window: ActionWindow,
) => Promise<{ status: 'ok'; count: number } | { status: 'not-found' | 'no-workflows' }>
