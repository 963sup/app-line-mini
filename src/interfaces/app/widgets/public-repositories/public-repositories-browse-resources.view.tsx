import { usePublicRepositories } from '../../features/repository/browse/repository-browse.entry'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import { Compass } from 'lucide-react'
import type { SearchHit } from '../../../../contexts/governance/contracts/iam-client.api'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/interfaces/shadcn/components/ui/empty'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { ResourceRow } from '../resource-row/resource-row-public.entry'

export function BrowseResources({
  subject,
  renderHit,
}: {
  subject: string
  renderHit: (hit: Extract<SearchHit, { kind: 'repository' }>) => ReactNode
}) {
  const query = usePublicRepositories(subject)
  if (query.isPending) return <p role="status">{m.loading_public_repositories()}</p>
  const repositories = query.data?.pages.flatMap((page) => page.repositories) ?? []
  return (
    <section aria-label={m.public_repository()} className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{m.public_repository()}</h2>
        <Button
          variant="outline"
          size="sm"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          {m.refresh_catalog()}
        </Button>
      </div>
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
