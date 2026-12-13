import { formatDate } from '@/app/i18n/formatting'
import * as m from '@/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import { ListFilter, Megaphone } from 'lucide-react'
import { Button } from '@/shadcn/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shadcn/components/ui/card'
import { Empty, EmptyHeader, EmptyTitle } from '@/shadcn/components/ui/empty'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { failureText } from '@/app/feedback/failure-text'
import { useRepositoryList } from '../../features/repository'
import { useRepositoryAnnouncements } from '../../features/content/announcement'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'

const history = 'https://github.com/963sup/app-line-mini/commits/work/'
const updates = [
  { commit: 'bef8611', date: '2026-12-11', title: 'Playground 加入示範資源與操作旅程' },
  { commit: '67e8d61', date: '2026-12-11', title: '整理 Tools 與 Repository Pulse 的來源接線' },
  { commit: '785ee15', date: '2026-12-11', title: '收件匣共用查詢並減少 Issue 讀取' },
]
const date = (value: number) => formatDate(value, { dateStyle: 'medium', timeZone: 'Asia/Taipei' })

type FeedProps = {
  repositoryId?: string
  onRepository: (id: string) => void
  repositoryLink: (ownerId: string, repositoryId: string, name: string) => ReactNode
}

export function FeedPage(props: FeedProps) {
  const session = useMiniAppContext()
  if (!session) return null
  const owner = session.selected
  return (
    <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,19rem)]">
      <section className="grid min-w-0 gap-4">
        <h1>{m.feed()}</h1>
        {owner && owner.kind !== 'Enterprise' ? (
          <RepositoryFeed {...props} ownerId={owner.id} subject={session.account.id} />
        ) : session.directory?.isError ? (
          <p role="alert">{failureText(session.directory.error)}</p>
        ) : owner ? (
          <p>{m.select_account_announcements()}</p>
        ) : (
          <p role="status">{m.loading_workspace()}</p>
        )}
      </section>
      <aside aria-label={m.latest_project_updates()}>
        <Card>
          <CardHeader>
            <CardTitle>{m.latest_project_updates()}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <ol className="grid gap-3 border-s ps-4">
              {updates.map((entry) => (
                <li key={entry.commit} className="grid gap-1">
                  <time className="text-xs text-muted-foreground" dateTime={entry.date}>
                    {entry.date}
                  </time>
                  <a
                    className="text-sm hover:underline"
                    href={`https://github.com/963sup/app-line-mini/commit/${entry.commit}`}
                  >
                    {entry.title}
                  </a>
                </li>
              ))}
            </ol>
            <a className="text-sm text-muted-foreground hover:underline" href={history}>
              {m.view_changelog()}
            </a>
          </CardContent>
        </Card>
      </aside>
    </div>
  )
}

function RepositoryFeed({
  ownerId,
  subject,
  repositoryId,
  onRepository,
  repositoryLink,
}: FeedProps & { ownerId: string; subject: string }) {
  const directory = useRepositoryList(subject, ownerId)
  if (directory.isPending) return <p role="status">{m.loading_repository_alt()}</p>
  if (directory.isError) return <p role="alert">{failureText(directory.error)}</p>
  const repositories = directory.data?.repositories.filter((entry) => !entry.summaryOnly) ?? []
  const repository = repositoryId
    ? repositories.find((entry) => entry.id === repositoryId)
    : repositories[0]
  if (!repositories.length)
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>{m.no_announcement_repositories()}</EmptyTitle>
        </EmptyHeader>
      </Empty>
    )
  return (
    <>
      <label className="flex flex-wrap items-center gap-2 justify-self-end text-sm">
        <ListFilter className="size-4" aria-hidden="true" /> {m.repository_alt()}
        <NativeSelect
          value={repository?.id ?? ''}
          onChange={(event) => onRepository(event.currentTarget.value)}
        >
          {!repository && (
            <NativeSelectOption value="">{m.select_repository_alt()}</NativeSelectOption>
          )}
          {repositories.map(({ id, name }) => (
            <NativeSelectOption key={id} value={id}>
              {name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      {repository && (
        <AnnouncementCards
          key={JSON.stringify([ownerId, repository.id])}
          ownerId={ownerId}
          subject={subject}
          repositoryId={repository.id}
          source={repositoryLink(ownerId, repository.id, repository.name)}
        />
      )}
    </>
  )
}

function AnnouncementCards({
  ownerId,
  subject,
  repositoryId,
  source,
}: {
  ownerId: string
  subject: string
  repositoryId: string
  source: ReactNode
}) {
  const query = useRepositoryAnnouncements({ ownerId, subject, repositoryId })
  if (query.isPending) return <p role="status">{m.loading_published_announcements()}</p>
  if (query.isError && !query.isFetchNextPageError) {
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
      </p>
    )
  }
  const rows =
    query.data?.pages
      .flatMap((page) => page.rows)
      .sort((left, right) => (right.publishedAt ?? 0) - (left.publishedAt ?? 0)) ?? []
  return (
    <div className="grid gap-4">
      {!rows.length && (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{m.no_published_announcements()}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      )}
      {rows.map((row) => (
        <article key={row.id}>
          <Card>
            <CardHeader>
              <CardDescription className="flex flex-wrap items-center gap-2">
                <Megaphone aria-hidden="true" className="size-4" /> {source}
                {row.publishedAt !== undefined && (
                  <time dateTime={new Date(row.publishedAt).toISOString()}>
                    {date(row.publishedAt)}
                  </time>
                )}
              </CardDescription>
              <h2 className="wrap-anywhere font-semibold">{row.title}</h2>
            </CardHeader>
            {row.body && (
              <CardContent>
                <p className="wrap-anywhere whitespace-pre-wrap">{row.body}</p>
              </CardContent>
            )}
          </Card>
        </article>
      ))}
      {query.isFetchNextPageError && <p role="alert">{failureText(query.error)}</p>}
      {query.hasNextPage && (
        <Button
          className="justify-self-start"
          variant="outline"
          disabled={query.isFetching}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage
            ? m.loading()
            : query.isFetchNextPageError
              ? m.retry()
              : m.load_more_announcements()}
        </Button>
      )}
    </div>
  )
}
