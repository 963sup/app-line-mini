import { compareByTitle } from '../../../contexts/account/contracts/client'
import type { TitledResource } from '../../../contexts/account/contracts/client'

const searchSorts = ['best-match', 'name-asc', 'name-desc'] as const
export type SearchSort = (typeof searchSorts)[number]

export function isSearchSort(value: unknown): value is SearchSort {
  return searchSorts.some((sort) => sort === value)
}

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
