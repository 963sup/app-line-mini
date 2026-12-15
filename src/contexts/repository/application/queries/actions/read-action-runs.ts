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
  // Direct lookups may return an internal receipt. Apply the same public boundary to both views.
  const visible = runs?.flatMap((run) =>
    'attempts' in run && workflows.includes(run.workflow)
      ? [{ ...run, attempts: [...run.attempts] }]
      : [],
  )
  if (!visible || (runId && !visible.length)) return { status: 'not-found' } as const
  return { status: 'ok', runs: visible } as const
}
