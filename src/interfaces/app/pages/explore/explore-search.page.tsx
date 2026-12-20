import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import type { SearchHit } from '../../../../contexts/governance/contracts/iam-client.api'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'
import { ResourceSearch } from '../../widgets/resource-search/resource-search-public.entry'
import type { SearchSort } from '../../features/account/search-sort/account-search-sort.entry'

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
        <h1>{m.search()}</h1>
        <p className="text-muted-foreground">{m.search_entities_description()}</p>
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
