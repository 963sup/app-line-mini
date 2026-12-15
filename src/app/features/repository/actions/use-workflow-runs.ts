import { useQuery } from '@tanstack/react-query'
import { repositoryKeys } from '../query-keys'
import type { ManualRun } from '../../../../contexts/repository/contracts/client'
export function useWorkflowRuns(
  subject: string,
  ownerId: string,
  repositoryId: string,
  runId?: string,
  workflow?: string,
) {
  const prefix = [...repositoryKeys.actions(subject, ownerId), repositoryId]
  return useQuery({
    queryKey: [...prefix, runId ?? null, runId ? null : (workflow ?? null)],
    refetchOnMount: 'always',
    queryFn: async ({ signal }) => {
      const runs =
        '/api/repositories/' +
        encodeURIComponent(ownerId) +
        '/' +
        encodeURIComponent(repositoryId) +
        '/actions/runs'
      const path = runId
        ? runs + '/' + encodeURIComponent(runId)
        : workflow
          ? runs + '?' + new URLSearchParams({ workflow })
          : runs
      const response = await fetch(path, { signal })
      if (!response.ok) throw response
      return ((await response.json()) as { runs: ManualRun[] }).runs
    },
    refetchInterval: (query) =>
      query.state.data?.some((run) => run.conclusion === null) ? 5000 : false,
  })
}
