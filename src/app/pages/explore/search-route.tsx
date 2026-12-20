import { isSearchSort } from '../../features/account/search-sort'
import type { SearchSort } from '../../features/account/search-sort'
import { lazy } from 'react'
import { renderResourceLink } from '../../layouts/mini-app/resource-navigation'
import { createFileRoute } from '@tanstack/react-router'
import {
  isSearchKind,
  searchTermLimit,
} from '../../../contexts/governance/contracts/iam-client.api'
import type { SearchHit } from '../../../contexts/governance/contracts/iam-client.api'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context'

const SearchPage = lazy(async () => ({
  default: (await import('./search-page')).SearchPage,
}))

export const Route = createFileRoute('/_mini-app/search')({
  validateSearch: (raw): { term?: string; sort?: SearchSort; kind?: SearchHit['kind'] } => ({
    term:
      typeof raw.term === 'string' && raw.term.trim().length <= searchTermLimit
        ? raw.term.trim() || undefined
        : undefined,
    sort: isSearchSort(raw.sort) && raw.sort !== 'best-match' ? raw.sort : undefined,
    kind: isSearchKind(raw.kind) ? raw.kind : undefined,
  }),
  component: RoutePage,
})

function RoutePage() {
  const { workspace, team, sort, kind, term } = Route.useSearch()
  const navigate = Route.useNavigate()
  const session = useMiniAppContext()
  if (!session) return null

  return (
    <SearchPage
      term={term ?? ''}
      sort={sort ?? 'best-match'}
      kind={kind}
      onSearch={(nextTerm, replace) =>
        void navigate({
          replace,
          search: (previous) => ({ ...previous, term: nextTerm || undefined }),
        })
      }
      onOptions={({ term: nextTerm, sort: nextSort, kind: nextKind }) =>
        void navigate({
          search: (previous) => ({
            ...previous,
            term: nextTerm || undefined,
            sort: nextSort === 'best-match' ? undefined : nextSort,
            kind: nextKind,
          }),
        })
      }
      renderHit={(hit) => renderResourceLink(hit, { workspace, team })}
    />
  )
}
