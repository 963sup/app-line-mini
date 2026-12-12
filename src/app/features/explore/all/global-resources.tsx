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
        <Spinner aria-hidden="true" /> 載入資源中…
      </p>
    )
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          重試
        </Button>
      </p>
    )
  if (!query.data) return null
  const { items, nextCursor, coverage } = query.data
  const visible = preview ? items.slice(0, 5) : items
  return (
    <div className="grid gap-2">
      {coverage === 'unavailable' && <p role="alert">部分來源無法讀取。</p>}
      {preview && nextCursor && coverage !== 'unavailable' && (
        <p className="text-sm text-muted-foreground">可在完整清單繼續查詢。</p>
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
            <EmptyTitle>沒有符合條件的資源</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : coverage === 'continuing' && !preview ? (
        <p>此頁沒有符合項目，可繼續查詢。</p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {!preview && pages.length > 1 && (
          <Button variant="outline" onClick={() => setPages(pages.slice(0, -1))}>
            上一頁
          </Button>
        )}
        {coverage === 'unavailable' && (
          <Button variant="outline" onClick={() => void query.refetch()}>
            重試本頁
          </Button>
        )}
        {!preview && nextCursor && coverage !== 'unavailable' && (
          <Button variant="outline" onClick={() => setPages((current) => [...current, nextCursor])}>
            下一頁
          </Button>
        )}
      </div>
    </div>
  )
}
