import { Button } from '@/shadcn/components/ui/button'
import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { readRepositoryRows } from '../../../../routes/functions/repository/star/read-stars.functions'
import { StarToggle } from '../star/repository-stars'
import { failureText } from '@/app/feedback/failure-text'

function updated(time: number) {
  const minutes = Math.max(0, Math.floor((Date.now() - time) / 60000))
  if (minutes < 1) return '剛剛更新'
  if (minutes < 60) return minutes + ' 分鐘前更新'
  if (minutes < 1440) return Math.floor(minutes / 60) + ' 小時前更新'
  if (minutes < 43200) return Math.floor(minutes / 1440) + ' 天前更新'
  return new Date(time).toLocaleDateString('zh-TW') + ' 更新'
}

function ActivityTrend({ days }: { days: number[] }) {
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
  renderLink,
}: {
  subject: string
  ownerId?: string
  renderLink: (repo: { id: string; name: string }) => ReactNode
}) {
  const query = useQuery({
    queryKey: ['repository.read-stars', subject, 'rows', ownerId],
    queryFn: async ({ signal }) => {
      const result = await readRepositoryRows({ data: { ownerId }, signal })
      if (result.status !== 'ok') throw result
      return result.repositories
    },
  })
  if (query.isPending) return <p role="status">載入 Repositories…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          重試
        </Button>
      </p>
    )
  if (!query.data.length)
    return (
      <p className="resource-list-empty" role="status">
        沒有可顯示的 Repositories。
      </p>
    )
  return (
    <ul className="resource-list">
      {query.data.map((repo) => (
        <li
          key={repo.id}
          className="resource-list-row grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="min-w-0 text-sm font-semibold text-primary [overflow-wrap:anywhere] hover:underline">
              {renderLink(repo)}
            </span>
            <span className="rounded-full border px-2 text-xs">
              {repo.visibility?.visible ? 'Public' : 'Private'}
            </span>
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
              title={new Date(repo.modifiedAt).toLocaleString('zh-TW')}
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
