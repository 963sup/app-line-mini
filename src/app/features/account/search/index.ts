import { useQuery } from '@tanstack/react-query'
import type { SearchHit } from '../../../../contexts/governance/contracts/iam-client.api'
import { searchOptions } from '../resources/search-options'
import { sortSearchHits } from '../search-sort'
import type { SearchSort } from '../search-sort'

export { SearchForm } from './search-form'
export { SearchTools, type SearchOptions } from './search-tools'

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
