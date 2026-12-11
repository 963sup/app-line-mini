import { lazy } from 'react'
import { renderResourceLink } from '../-resource-link'
import { createFileRoute } from '@tanstack/react-router'
import {
  isSearchKind,
  isSearchSort,
  searchTermLimit,
  type SearchHit,
  type SearchSort,
} from '../../../contexts/explore/contracts/client'

const SearchPage = lazy(async () => ({
  default: (await import('../../../app/pages/explore/search-page')).SearchPage,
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
  return (
    <SearchPage
      term={term ?? ''}
      sort={sort ?? 'best-match'}
      kind={kind}
      onSearch={(term, replace) =>
        void navigate({ replace, search: (previous) => ({ ...previous, term: term || undefined }) })
      }
      onOptions={({ term, sort, kind }) =>
        void navigate({
          search: (previous) => ({
            ...previous,
            term: term || undefined,
            sort: sort === 'best-match' ? undefined : sort,
            kind,
          }),
        })
      }
      renderHit={(hit) => renderResourceLink(hit, { workspace, team })}
    />
  )
}
