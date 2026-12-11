import type { ReactNode } from 'react'
import { Rss } from 'lucide-react'
import { Button } from '@/shadcn/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shadcn/components/ui/empty'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { failureText } from '@/app/feedback/failure-text'
import type { NotificationRepository } from '../../../contexts/notification/contracts/client'
import { useRepositoryWatch, useWatchedRepositories } from '../../features/notification'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'

type FeedFilters = { repo?: string; days: 7 | 30 }

export function FeedPage(props: {
  filters: FeedFilters
  onFilters: (filters: FeedFilters) => void
  renderIssue: (repository: NotificationRepository, number: number) => ReactNode
  watchingLink: ReactNode
}) {
  const session = useMiniAppContext()
  if (!session) return null
  return <WatchedFeed {...props} subject={session.account.id} />
}

function WatchedFeed({
  subject,
  filters,
  onFilters,
  renderIssue,
  watchingLink,
}: Parameters<typeof FeedPage>[0] & { subject: string }) {
  const query = useWatchedRepositories(subject)
  const repositories = [...(query.data?.watching ?? [])].sort(
    (a, b) =>
      a.repositoryName.localeCompare(b.repositoryName) ||
      a.repositoryId.localeCompare(b.repositoryId),
  )
  const selected = filters.repo
    ? repositories.find((repository) => repository.repositoryId === filters.repo)
    : repositories[0]

  return (
    <>
      <header className="grid gap-2">
        <h1>Feed</h1>
        <p className="text-muted-foreground">查看程式庫開始關注後的近期 Issue 關閉活動。</p>
      </header>
      {query.isPending ? (
        <p role="status">載入關注清單…</p>
      ) : query.isError ? (
        <p role="alert">
          {failureText(query.error)}{' '}
          <Button variant="outline" onClick={() => void query.refetch()}>
            重試
          </Button>
        </p>
      ) : repositories.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Rss />
            </EmptyMedia>
            <EmptyTitle>尚未關注程式庫</EmptyTitle>
            <EmptyDescription>在程式庫中選擇 Watch，就能在這裡查閱活動。</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>{watchingLink}</EmptyContent>
        </Empty>
      ) : (
        <>
          <section aria-label="活動篩選" className="flex flex-wrap items-end gap-3">
            <label className="grid min-w-0 max-w-full gap-1 text-sm">
              關注的程式庫
              <NativeSelect
                className="max-w-full"
                value={selected?.repositoryId ?? ''}
                onChange={(event) =>
                  onFilters({ ...filters, repo: event.target.value || undefined })
                }
              >
                {!selected && <NativeSelectOption value="">請選擇程式庫</NativeSelectOption>}
                {repositories.map((repository) => (
                  <NativeSelectOption key={repository.repositoryId} value={repository.repositoryId}>
                    {repository.repositoryName}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </label>
            <label className="grid gap-1 text-sm">
              期間
              <NativeSelect
                value={filters.days}
                onChange={(event) =>
                  onFilters({ ...filters, days: event.target.value === '30' ? 30 : 7 })
                }
              >
                <NativeSelectOption value={7}>近 7 天</NativeSelectOption>
                <NativeSelectOption value={30}>近 30 天</NativeSelectOption>
              </NativeSelect>
            </label>
            {watchingLink}
          </section>
          {selected ? (
            <RepositoryClosureFeed
              subject={subject}
              repositoryId={selected.repositoryId}
              days={filters.days}
              renderIssue={(number) => renderIssue(selected, number)}
            />
          ) : (
            <p role="status">這個程式庫已不在你的關注清單中。</p>
          )}
        </>
      )}
    </>
  )
}

const activityTime = new Intl.DateTimeFormat('zh-TW', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Taipei',
})

function RepositoryClosureFeed({
  subject,
  repositoryId,
  days,
  renderIssue,
}: {
  subject: string
  repositoryId: string
  days: 7 | 30
  renderIssue: (number: number) => ReactNode
}) {
  const query = useRepositoryWatch({ subject, repositoryId })
  if (query.isPending) return <p role="status">載入關閉活動…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button variant="outline" onClick={() => void query.refetch()}>
          重試
        </Button>
      </p>
    )
  const events = query.data.recent.filter(
    (event) => event.occurredAt >= Date.now() - days * 86_400_000,
  )
  if (!query.data.watching || !events.length)
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>此期間尚無關注的 Issue 關閉活動</EmptyTitle>
        </EmptyHeader>
      </Empty>
    )
  return (
    <ul className="resource-list">
      {events.map((event) => (
        <li
          key={event.id}
          className="resource-list-row flex flex-wrap items-baseline justify-between gap-2 px-3 py-2"
        >
          {renderIssue(event.number)}
          <time
            className="text-sm text-muted-foreground"
            dateTime={new Date(event.occurredAt).toISOString()}
          >
            {activityTime.format(event.occurredAt)}
          </time>
        </li>
      ))}
    </ul>
  )
}
