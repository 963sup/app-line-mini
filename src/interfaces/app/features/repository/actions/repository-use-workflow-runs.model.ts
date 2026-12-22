import { requestOk } from '../../../../../infrastructure/http/request/http-json-client.browser'
import { workflowRoot } from './repository-workflow-root.model'
import { useRepository } from '../repository-use-repository.model'
import type { ManualRun } from '../../../../../contexts/collaboration/contracts/repository-client.api'

export function useWorkflowRuns(
  subject: string,
  ownerId: string,
  repositoryId: string,
  runId?: string,
  workflow?: string,
) {
  const { sources, useView } = useRepository()
  const prefix = [...sources.actions(subject, ownerId), repositoryId]
  const queryKey = [...prefix, runId ?? null, runId ? null : (workflow ?? null)]
  return useView('runs', {
    queryKey,

    queryFn: async ({ signal }) => {
      const runs = (await workflowRoot(subject, ownerId, repositoryId)) + '/runs'
      const path = runId
        ? runs + '/' + encodeURIComponent(runId)
        : workflow
          ? runs + '?' + new URLSearchParams({ workflow })
          : runs
      const response = await requestOk(path, { signal })
      return runId
        ? [(await response.json()) as ManualRun]
        : ((await response.json()) as { workflow_runs: Array<ManualRun> }).workflow_runs
    },
  })
}
