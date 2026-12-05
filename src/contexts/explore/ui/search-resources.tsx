import { failureText } from '../../../integrations/http/failure-text'
import { queryOptions, useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Button } from '../../../shadcn/components/ui/button'
import { Input } from '../../../shadcn/components/ui/input'
import { run } from '../adapters/in/search-resources.functions'
import type { SearchHit } from '../contracts/index'

export const exploreScope = (subject: string) => ['explore.search-resources', subject] as const
function searchOptions(subject: string, term: string, ownerId?: string) {
  return queryOptions({
    queryKey: [...exploreScope(subject), term, ownerId ?? null],
    enabled: !!term,
    queryFn: async ({ signal }) => {
      const result = await run({ data: { subject, term, ...(ownerId ? { ownerId } : {}) }, signal })
      if (result.status !== 'ok') throw result
      return result.hits
    },
  })
}
export function ResourceSearch({
  subject,
  workspace,
  term,
  scoped,
  onSearch,
  renderHit,
}: {
  subject: string
  workspace: string
  term: string
  scoped: boolean
  onSearch: (term: string, scoped: boolean) => void
  renderHit: (hit: SearchHit) => ReactNode
}) {
  const query = useQuery(searchOptions(subject, term, scoped ? workspace : undefined))
  return (
    <section className="grid gap-3" aria-label="搜尋資源">
      <form
        key={JSON.stringify([term, scoped])}
        onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const text = String(data.get('term') ?? '').trim()
          const local = data.has('scope')
          if (text && text === term && local === scoped) void query.refetch()
          else onSearch(text, local)
        }}
      >
        <label>
          帳戶、儲存庫或專案名稱
          <Input name="term" type="search" maxLength={128} defaultValue={term} />
        </label>
        <label>
          <input name="scope" type="checkbox" defaultChecked={scoped} />
          僅搜尋目前工作區
        </label>
        <Button type="submit">搜尋</Button>
      </form>
      {term &&
        (query.isFetching ? (
          <p role="status">搜尋中…</p>
        ) : query.isError ? (
          <p role="alert">
            {failureText(query.error)}
            <Button onClick={() => void query.refetch()}>重試</Button>
          </p>
        ) : query.data?.length ? (
          <ul>
            {query.data.map((hit) => (
              <li key={hit.kind + hit.id}>
                {{ account: 'Account', organization: 'Organization', project: 'Project', repository: 'Repository' }[hit.kind]} · {renderHit(hit)}
              </li>
            ))}
          </ul>
        ) : (
          <p>沒有可存取的符合項目。</p>
        ))}
    </section>
  )
}
