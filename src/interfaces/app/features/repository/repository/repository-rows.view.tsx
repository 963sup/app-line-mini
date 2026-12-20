import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import { useRepository } from '../repository-use-repository.model'
import { formatDate, formatDateTime } from '@/interfaces/app/i18n/i18n-formatting.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Badge } from '@/interfaces/shadcn/components/ui/badge'
import type { ReactNode } from 'react'
import { readRepositoryRows } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/repository/read-repository-rows.functions'
import { StarToggle } from '../star/repository-stars.view'

function updated(time: number) {
  const minutes = Math.max(0, Math.floor((Date.now() - time) / 60000))
  if (minutes < 1) return m.updated_now()
  if (minutes < 60) return m.updated_minutes({ count: minutes })
  if (minutes < 1440) return m.updated_hours({ count: Math.floor(minutes / 60) })
  if (minutes < 43200) return m.updated_days({ count: Math.floor(minutes / 1440) })
  return m.updated_date({ date: formatDate(time) })
}

function ActivityTrend({ days }: { days: Array<number> }) {
  const peak = Math.max(1, ...days)
  const points = days
    .map((count, index) => [index * 4, 22 - (count / peak) * 19].join(','))
    .join(' ')
  const label = '近 30 天建立 ' + days.reduce((a, b) => a + b, 0) + ' 個 Issue'
  return (
    <svg
      viewBox="0 0 120 25"
      className="h-7 w-24 text-muted-foreground sm:w-32"
      role="img"
      aria-label={label}
    >
      <title>{label}</title>
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}

export function RepositoryRows({
  subject,
  ownerId = subject,
  filter = '',
  renderLink,
}: {
  subject: string
  ownerId?: string
  filter?: string
  renderLink: (repo: { id: string; name: string }) => ReactNode
}) {
  const { sources, useView } = useRepository()
  const query = useView('directory', {
    queryKey: sources.starResult(subject, 'rows', ownerId),
    queryFn: async ({ signal }) => {
      const result = await readRepositoryRows({ data: { ownerId }, signal })
      if (result.status !== 'ok') throw result
      return result.repositories
    },
  })
  if (query.isPending) return <p role="status">{m.loading_repositories()}</p>
  if (query.isError)
    return <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
  if (!query.data.length)
    return (
      <p className="resource-list-empty" role="status">
        {m.no_repositories()}
      </p>
    )
  const rows = query.data.filter((repo) =>
    repo.name.toLowerCase().includes(filter.trim().toLowerCase()),
  )
  if (!rows.length) return <p role="status">{m.nothing_matches()}</p>
  return (
    <ul className="resource-list">
      {rows.map((repo) => (
        <li
          key={repo.id}
          className="resource-list-row grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="min-w-0 text-sm font-semibold text-primary [overflow-wrap:anywhere] hover:underline">
              {renderLink(repo)}
            </span>
            <Badge variant="outline">
              {m.repo_name_label()} ·{' '}
              {repo.visibility?.visible ? m.visibility_public() : m.visibility_private()}
            </Badge>
          </div>
          {repo.activity && (
            <div className="justify-self-end">
              <StarToggle
                subject={subject}
                repositoryId={repo.id}
                starred={repo.activity.starred}
              />
            </div>
          )}
          {repo.modifiedAt !== undefined && (
            <time
              className="col-start-1 self-end text-xs text-muted-foreground"
              dateTime={new Date(repo.modifiedAt).toISOString()}
              title={formatDateTime(repo.modifiedAt)}
            >
              {updated(repo.modifiedAt)}
            </time>
          )}
          {repo.activity && (
            <div className="col-start-2 justify-self-end">
              <ActivityTrend days={repo.activity.days} />
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
