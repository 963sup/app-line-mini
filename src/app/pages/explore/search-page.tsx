import type { ReactNode } from 'react'
import type { SearchHit, SearchSort } from '../../../contexts/explore/contracts/client'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'
import { ResourceSearch } from '../../features/explore'

export function SearchPage({
  term,
  sort,
  kind,
  onSearch,
  onOptions,
  renderHit,
}: {
  term: string
  sort: SearchSort
  kind?: SearchHit['kind']
  onSearch: (term: string, replace?: boolean) => void
  onOptions: (options: { term: string; sort: SearchSort; kind?: SearchHit['kind'] }) => void
  renderHit: (hit: SearchHit) => ReactNode
}) {
  const session = useMiniAppContext()
  if (!session) return null
  return (
    <>
      <header className="grid gap-2">
        <h1>Search</h1>
        <p className="text-muted-foreground">以名稱查找帳戶、組織、程式庫與專案。</p>
      </header>
      <ResourceSearch
        subject={session.account.id}
        term={term}
        live
        onSearch={onSearch}
        renderHit={renderHit}
        options={{ sort, kind, onChange: onOptions }}
      />
    </>
  )
}
