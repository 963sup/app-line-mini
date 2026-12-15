import { queryOptions } from '@tanstack/react-query'
import { searchScope } from '../query-keys'
import { run } from '../../../../routes/functions/account/search/search-resources.functions'

export function searchOptions(
  subject: string,
  term: string,
  ownerId?: string,
  profilesOnly = false,
) {
  return queryOptions({
    queryKey: [
      ...searchScope(subject, ownerId ?? null),
      term,
      ...(profilesOnly ? ['profiles'] : []),
    ],
    enabled: !!term,
    queryFn: async ({ signal }) => {
      const result = await run({
        data: {
          subject,
          term,
          ...(profilesOnly && { profilesOnly }),
          ...(ownerId ? { ownerId } : {}),
        },
        signal,
      })
      if (result.status !== 'ok') throw result
      return result.hits
    },
  })
}
