import { useQuery } from '@tanstack/react-query'
import type { SearchHit } from '../../../../../contexts/governance/contracts/iam-client.api'
import { searchOptions } from '../resources/account-search-options.model'
import { sortSearchHits } from '../search-sort/account-search-sort.entry'
import type { SearchSort } from '../search-sort/account-search-sort.entry'

export { SearchForm } from './account-search-form.view'
export { SearchTools, type SearchOptions } from './account-search-tools.view'

/** Filtering and optional ranking operate on the authorized hits without changing the cache key. */
export function useResourceSearch(
  subject: string,
  term: string,
  ownerId?: string,
  kind?: SearchHit['kind'],
  sort?: SearchSort,
) {
  const query = useQuery(searchOptions(subject, term, ownerId))
  const matches = query.data?.filter((hit) => !kind || hit.kind === kind)
  return { query, hits: sort && matches ? sortSearchHits(matches, term, sort) : matches }
}
