import * as m from '@/app/i18n/generated/messages.js'
import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { GlobalResource, ResourceView } from '../../../../contexts/explore/contracts/client'
import { run } from '../../../../routes/functions/explore/all/list-global-resources.functions'
import { failureText } from '../../../feedback/failure-text'
import { resourceListKey } from '../query-keys'
import { ResourceRow } from '../resource-row'
import { Empty, EmptyHeader, EmptyTitle } from '@/shadcn/components/ui/empty'
import { Spinner } from '@/shadcn/components/ui/spinner'
import { Button } from '../../../../shadcn/components/ui/button'

export function GlobalResources({
  subject,
  view,
  renderHit,
  preview = false,
}: {
  subject: string
  view: ResourceView
  renderHit: (hit: GlobalResource) => ReactNode
  preview?: boolean
}) {
  const [pages, setPages] = useState<(string | undefined)[]>([undefined])
  const cursor = pages[pages.length - 1]
  const query = useQuery({
    refetchOnMount: 'always',
    queryKey: resourceListKey(subject, view, cursor),
    queryFn: async ({ signal }) => {
      const result = await run({ data: { subject, ...view, cursor }, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })
  if (query.isFetching)
    return (
      <p role="status" className="flex items-center gap-2">
        <Spinner aria-hidden="true" /> {m.loading_resources()}
      </p>
    )
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
      </p>
    )
  if (!query.data) return null
  const { items, nextCursor, coverage } = query.data
  const visible = preview ? items.slice(0, 5) : items
  return (
    <div className="grid gap-2">
      {coverage === 'unavailable' && <p role="alert">{m.partial_sources_unavailable()}</p>}
      {preview && nextCursor && coverage !== 'unavailable' && (
        <p className="text-sm text-muted-foreground">{m.continue_full_list()}</p>
      )}
      {visible.length ? (
        <ul className="resource-list">
          {visible.map((item) => (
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
      ) : coverage === 'continuing' && !preview ? (
        <p>{m.no_items_continue_search()}</p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {!preview && pages.length > 1 && (
          <Button variant="outline" onClick={() => setPages(pages.slice(0, -1))}>
            {m.previous_page()}
          </Button>
        )}
        {coverage === 'unavailable' && (
          <Button variant="outline" onClick={() => void query.refetch()}>
            {m.retry_page()}
          </Button>
        )}
        {!preview && nextCursor && coverage !== 'unavailable' && (
          <Button variant="outline" onClick={() => setPages((current) => [...current, nextCursor])}>
            {m.next_page()}
          </Button>
        )}
      </div>
    </div>
  )
}
