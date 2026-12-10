import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { SearchHit } from '../../../../contexts/explore/contracts/client'
import { run } from '../../../../routes/functions/explore/browse/browse-resources.functions'
import { Button } from '../../../../shadcn/components/ui/button'
import { failureText } from '@/app/feedback/failure-text'
import { browseScope } from '../query-keys'

export function BrowseResources({
  subject,
  ownerId,
  renderHit,
}: {
  subject: string
  ownerId: string
  renderHit: (hit: Extract<SearchHit, { kind: 'repository' | 'project' }>) => ReactNode
}) {
  const query = useQuery({
    queryKey: browseScope(subject, ownerId),
    refetchOnMount: 'always',
    queryFn: async ({ signal }) => {
      const result = await run({ data: { subject, ownerId }, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })

  if (query.isFetching) return <p role="status">載入探索資源…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)} <Button onClick={() => void query.refetch()}>重試</Button>
      </p>
    )
  if (!query.data) return null

  return (
    <div className="grid min-w-0 gap-6 sm:grid-cols-2">
      {[
        { title: '儲存庫', items: query.data.repositories },
        { title: '專案', items: query.data.projects },
      ].map(({ title, items }) => (
        <section key={title} className="grid min-w-0 content-start gap-2" aria-label={title}>
          <h2 className="text-lg font-semibold">{title}</h2>
          {items.length ? (
            <ul className="divide-y">
              {items.map((hit) => (
                <li key={hit.id} className="py-2 text-sm break-words [&_a]:hover:underline">
                  {renderHit(hit)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">目前沒有可瀏覽的{title}。</p>
          )}
        </section>
      ))}
    </div>
  )
}
