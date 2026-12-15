import { queryOptions } from '@tanstack/react-query'
import { searchScope } from '../query-keys'
import { run } from '../../../../routes/functions/account/search/search-resources.functions'

export function searchOptions(subject: string, term: string, ownerId?: string) {
  return queryOptions({
    queryKey: [...searchScope(subject, ownerId ?? null), term],
    enabled: !!term,
    queryFn: async ({ signal }) => {
      const result = await run({ data: { subject, term, ...(ownerId ? { ownerId } : {}) }, signal })
      if (result.status !== 'ok') throw result
      return result.hits
    },
  })
}
