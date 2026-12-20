import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useState } from 'react'
import type { ReactNode } from 'react'
import type {
  GlobalResource,
  ResourceView,
} from '../../../../contexts/governance/contracts/iam-client.api'
import { useGlobalResourcePage } from '../../features/account/resources/account-resources.entry'
import { ResourceRow } from '../resource-row/resource-row-public.entry'
import { Empty, EmptyHeader, EmptyTitle } from '@/interfaces/shadcn/components/ui/empty'
import { Spinner } from '@/interfaces/shadcn/components/ui/spinner'
import { Button } from '../../../shadcn/components/ui/button'

export function GlobalResources({
  subject,
  view,
  renderHit,
}: {
  subject: string
  view: ResourceView
  renderHit: (hit: GlobalResource) => ReactNode
}) {
  const [pages, setPages] = useState<Array<string | undefined>>([undefined])
  const cursor = pages[pages.length - 1]
  const query = useGlobalResourcePage(subject, view, cursor)
  if (query.isFetching)
    return (
      <p role="status" className="flex items-center gap-2">
        <Spinner aria-hidden="true" /> {m.loading_resources()}
      </p>
    )
  if (query.isError)
    return <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
  if (!query.data) return null
  const { items, nextCursor, coverage } = query.data
  return (
    <div className="grid gap-2">
      {coverage === 'unavailable' && <p role="alert">{m.partial_sources_unavailable()}</p>}
      {items.length ? (
        <ul className="resource-list">
          {items.map((item) => (
            <ResourceRow
              key={JSON.stringify([
                item.ownerId,
                'repositoryId' in item ? item.repositoryId : null,
                item.id,
              ])}
              hit={item}
            >
              {renderHit(item)}
            </ResourceRow>
          ))}
        </ul>
      ) : coverage === 'complete' ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{m.no_matching_resources()}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : coverage === 'continuing' ? (
        <p>{m.no_items_continue_search()}</p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {pages.length > 1 && (
          <Button variant="outline" onClick={() => setPages(pages.slice(0, -1))}>
            {m.previous_page()}
          </Button>
        )}
        {coverage === 'unavailable' && (
          <Button variant="outline" onClick={() => void query.refetch()}>
            {m.retry_page()}
          </Button>
        )}
        {nextCursor && coverage !== 'unavailable' && (
          <Button variant="outline" onClick={() => setPages((current) => [...current, nextCursor])}>
            {m.next_page()}
          </Button>
        )}
      </div>
    </div>
  )
}
