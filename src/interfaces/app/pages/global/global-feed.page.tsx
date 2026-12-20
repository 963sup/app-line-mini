import { formatDateTime } from '@/interfaces/app/i18n/i18n-formatting.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import { ListFilter, Megaphone } from 'lucide-react'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '@/interfaces/shadcn/components/ui/card'
import { Empty, EmptyHeader, EmptyTitle } from '@/interfaces/shadcn/components/ui/empty'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import { publicFailureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useRepository, useRepositoryList } from '../../features/repository/repository-public.entry'
import { announcementOptions } from '../../features/content/announcement/content-announcement.entry'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'
import { ActivityLayout } from '../../layouts/mini-app/mini-app-activity.layout'

const date = (value: number) =>
  formatDateTime(value, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Taipei' })

type FeedProps = {
  repositoryId?: string
  onRepository: (id: string) => void
  repositoryLink: (ownerId: string, repositoryId: string, name: string) => ReactNode
}

export function FeedPage(props: FeedProps) {
  const session = useMiniAppContext()
  if (!session) return null
  const owner = session.selected
  const directory = session.directory
  return (
    <ActivityLayout subject={session.account.id}>
      <section className="grid min-w-0 gap-4">
        <h1>{m.feed()}</h1>
        {owner && owner.kind !== 'Enterprise' ? (
          <RepositoryFeed {...props} ownerId={owner.id} subject={session.account.id} />
        ) : directory?.isError ? (
          <ReadFailure
            message={publicFailureText(directory.error, m.feed_load_failed())}
            onRetry={() => void directory.refetch()}
          />
        ) : owner ? (
          <p>{m.select_account_announcements()}</p>
        ) : (
          <p role="status">{m.loading_workspace()}</p>
        )}
      </section>
    </ActivityLayout>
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
  if (directory.isError)
    return (
      <ReadFailure
        message={publicFailureText(directory.error, m.feed_load_failed())}
        onRetry={() => void directory.refetch()}
      />
    )
  const repositories = directory.data.repositories.filter((entry) => !entry.summaryOnly)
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
      {!repository && <p role="status">{m.feed_repo_unavailable()}</p>}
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
  const query = useRepository().usePagedView(
    'feed',
    announcementOptions({ ownerId, subject, repositoryId }),
  )
  if (query.isPending) return <p role="status">{m.loading_published_announcements()}</p>
  if (query.isError)
    return (
      <ReadFailure
        message={publicFailureText(query.error, m.feed_load_failed())}
        onRetry={() => void query.refetch()}
      />
    )
  const rows = query.data.rows
  return (
    <div className="grid gap-4">
      {!rows.length && !query.hasNextPage && (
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
                <time dateTime={new Date(row.publishedAt).toISOString()}>
                  {date(row.publishedAt)}
                </time>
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
      {query.hasNextPage && (
        <Button
          className="justify-self-start"
          variant="outline"
          disabled={query.isFetching}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? m.loading() : m.load_more_announcements()}
        </Button>
      )}
    </div>
  )
}
