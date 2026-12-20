import { compareByTitle } from '../../../../../contexts/governance/contracts/iam-client.api'
import type { TitledResource } from '../../../../../contexts/governance/contracts/iam-client.api'

const searchSorts = ['best-match', 'name-asc', 'name-desc'] as const
export type SearchSort = (typeof searchSorts)[number]

/** Validate route and saved preferences without loading search controls or RPCs. */
export function isSearchSort(value: unknown): value is SearchSort {
  return searchSorts.some((sort) => sort === value)
}

/** Rank a copy of the visible hits so other observers retain the original source order. */
export function sortSearchHits<T extends TitledResource>(
  hits: ReadonlyArray<T>,
  term: string,
  sort: SearchSort,
) {
  const needle = term.toLowerCase()
  const rank = (hit: T) => {
    const title = hit.title.toLowerCase()
    return title === needle ? 0 : title.startsWith(needle) ? 1 : 2
  }
  return [...hits].sort((a, b) => {
    if (sort === 'best-match') return rank(a) - rank(b) || compareByTitle(a, b)
    return sort === 'name-desc' ? compareByTitle(b, a) : compareByTitle(a, b)
  })
}
