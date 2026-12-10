import type { ReactNode } from 'react'
import { repositoryKeys } from '../query-keys'
import { useQuery } from '@tanstack/react-query'
import { failureText } from '@/app/feedback/failure-text'
import {
  findWorkflow,
  type WorkflowId,
  type AchievementRun,
} from '../../../../contexts/repository/contracts/client'

export function RepositoryActions({
  subject,
  ownerId,
  repositoryId,
  runId,
  workflow,
  renderRun,
}: {
  subject: string
  ownerId: string
  repositoryId: string
  workflow?: WorkflowId
  renderRun?: (id: string, label: string) => ReactNode
  runId?: string
}) {
  const query = useQuery({
    queryKey: [
      ...repositoryKeys.actions(subject, ownerId),
      repositoryId,
      runId ?? null,
      runId ? null : (workflow ?? null),
    ],
    refetchOnMount: 'always',
    queryFn: async ({ signal }) => {
      const runs = `/api/repositories/${encodeURIComponent(ownerId)}/${encodeURIComponent(repositoryId)}/actions/runs`
      const path = runId
        ? `${runs}/${encodeURIComponent(runId)}`
        : workflow
          ? `${runs}?${new URLSearchParams({ workflow })}`
          : runs
      const response = await fetch(path, { signal })
      if (!response.ok) throw response
      return ((await response.json()) as { runs: AchievementRun[] }).runs
    },
  })
  return (
    <section className="grid gap-3">
      <h2>{runId ? 'Run details' : 'Actions'}</h2>
      {query.isError ? (
        <p role="alert">{failureText(query.error)}</p>
      ) : !query.data ? (
        <p>載入中…</p>
      ) : !query.data.length ? (
        <p role="status" className="text-sm text-muted-foreground">
          尚無執行紀錄
        </p>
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
                {renderRun?.(
                  run.trigger.id,
                  new Date(run.trigger.occurredAt).toLocaleString() + ' · ' + run.conclusion,
                )}
              </>
            )}
          </article>
        ))
      )}
    </section>
  )
}
