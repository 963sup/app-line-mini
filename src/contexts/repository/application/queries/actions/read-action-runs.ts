import { repositoryWorkflows, visibleWorkflowIds } from '../../../domain/actions/workflows.ts'
import type { LoadActionRuns } from '../../ports/out/actions/read-action-runs.ts'

export async function readActionRuns(
  subject: string,
  {
    ownerId,
    repositoryId,
    runId,
    workflow,
  }: { ownerId: string; repositoryId: string; runId: string | null; workflow?: string },
  load: LoadActionRuns,
) {
  const workflows = visibleWorkflowIds(repositoryWorkflows, workflow)
  const runs = await load(subject, { ownerId, repositoryId, runId, workflows })
  if (!runs || (runId && !runs.some((run) => workflows.includes(run.workflow))))
    return { status: 'not-found' } as const
  return {
    status: 'ok',
    runs: runs
      .filter((run) => workflows.includes(run.workflow))
      .map((run) => ('attempts' in run ? { ...run, attempts: [...run.attempts] } : run)),
  } as const
}
