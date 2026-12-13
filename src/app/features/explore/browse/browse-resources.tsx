import * as m from '@/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Compass } from 'lucide-react'
import type { SearchHit } from '../../../../contexts/explore/contracts/client'
import { run } from '../../../../routes/functions/explore/browse/browse-resources.functions'
import { Button } from '@/shadcn/components/ui/button'
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/shadcn/components/ui/empty'
import { failureText } from '@/app/feedback/failure-text'
import { browseScope } from '../query-keys'
import { ResourceRow } from '../resource-row'

type BrowsePage = Extract<Awaited<ReturnType<typeof run>>, { status: 'ok' }>

export function BrowseResources({
  subject,
  renderHit,
}: {
  subject: string
  renderHit: (hit: Extract<SearchHit, { kind: 'repository' }>) => ReactNode
}) {
  const query = useInfiniteQuery({
    queryKey: browseScope(subject),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page: BrowsePage) => page.nextCursor ?? undefined,
    queryFn: async ({ signal, pageParam: after }) => {
      const result = await run({ data: { subject, after }, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })
  if (query.isPending) return <p role="status">{m.loading_public_repositories()}</p>
  const repositories = query.data?.pages.flatMap((page) => page.repositories) ?? []
  return (
    <section aria-label={m.public_repository()} className="grid gap-3">
      <h2 className="text-lg font-semibold">{m.public_repository()}</h2>
      {repositories.length > 0 && (
        <ul className="resource-list">
          {repositories.map((hit) => (
            <ResourceRow key={hit.id} hit={hit}>
              {renderHit(hit)}
            </ResourceRow>
          ))}
        </ul>
      )}
      {query.isError ? (
        <p role="alert">
          {failureText(query.error)}{' '}
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())
            }
          >
            {m.retry()}
          </Button>
        </p>
      ) : repositories.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Compass />
            </EmptyMedia>
            <EmptyTitle>{m.no_public_repositories()}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        query.hasNextPage && (
          <Button
            className="justify-self-start"
            variant="outline"
            disabled={query.isFetching}
            onClick={() => void query.fetchNextPage()}
          >
            {query.isFetchingNextPage ? m.loading() : m.load_more()}
          </Button>
        )
      )}
    </section>
  )
}
