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
  if (query.isPending) return <p role="status">載入公開程式庫…</p>
  const repositories = query.data?.pages.flatMap((page) => page.repositories) ?? []
  return (
    <section aria-label="公開程式庫" className="grid gap-3">
      <h2 className="text-lg font-semibold">公開程式庫</h2>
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
            重試
          </Button>
        </p>
      ) : repositories.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Compass />
            </EmptyMedia>
            <EmptyTitle>目前沒有已發布的程式庫</EmptyTitle>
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
            {query.isFetchingNextPage ? '載入中…' : '載入更多'}
          </Button>
        )
      )}
    </section>
  )
}
