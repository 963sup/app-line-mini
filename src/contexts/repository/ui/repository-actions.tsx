import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { failureText } from '../../../integrations/http/failure-text'
import {
  repositoryWorkflows,
  findWorkflow,
  type WorkflowId,
  type AchievementRun,
} from '../contracts'

export function RepositoryActions({
  ownerId,
  repositoryId,
  runId,
  workflow,
}: {
  ownerId: string
  repositoryId: string
  workflow?: WorkflowId
  runId?: string
}) {
  const query = useQuery({
    queryKey: ['repository-action-runs', ownerId, repositoryId, runId, workflow],
    refetchOnMount: 'always',
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ repositoryId })
      if (runId) params.set('runId', runId)
      else if (workflow) params.set('workflow', workflow)
      const response = await fetch('/api/repository/action-runs?' + params, { signal })
      if (!response.ok) throw response
      return ((await response.json()) as { runs: AchievementRun[] }).runs
    },
  })
  return (
    <section className="grid gap-3">
      <h2>{runId ? 'Run details' : 'Actions'}</h2>
      {!runId && (
        <>
          <h3>Workflows</h3>
          <nav aria-label="Workflows" className="flex flex-wrap gap-2">
            {[{ id: undefined, name: 'All workflows' }, ...repositoryWorkflows].map((item) => (
              <Link
                key={item.id ?? 'all'}
                to="/repositories/$ownerId/$repositoryId/actions"
                params={{ ownerId, repositoryId }}
                search={{ workflow: item.id }}
                activeOptions={{ exact: true, includeSearch: true }}
                aria-current={workflow === item.id ? 'page' : undefined}
                className={
                  workflow === item.id
                    ? 'rounded border bg-muted px-3 py-1 font-semibold'
                    : 'rounded border px-3 py-1'
                }
              >
                {item.name}
              </Link>
            ))}
          </nav>
          <h3>Workflow runs</h3>
        </>
      )}
      {query.isError ? (
        <p role="alert">{failureText(query.error)}</p>
      ) : !query.data ? (
        <p>載入中…</p>
      ) : !query.data.length ? (
        <p>尚無執行紀錄</p>
      ) : (
        query.data.map((run) => (
          <article key={run.trigger.id}>
            {runId ? (
              <>
                <h3>
                  {findWorkflow(run.workflow)?.name ?? run.workflow} · v{run.workflowVersion}
                </h3>
                <p>觸發事件：{run.trigger.type}</p>
                <p>
                  {new Date(run.trigger.occurredAt).toLocaleString()} · {run.conclusion}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  {findWorkflow(run.workflow)?.name ?? run.workflow}
                </p>
                <Link
                  to="/repositories/$ownerId/$repositoryId/actions/runs/$runId"
                  params={{ ownerId, repositoryId, runId: run.trigger.id }}
                  search={{ workflow }}
                >
                  {new Date(run.trigger.occurredAt).toLocaleString()} · {run.conclusion}
                </Link>
              </>
            )}
          </article>
        ))
      )}
    </section>
  )
}
