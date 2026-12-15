import { useQuery } from '@tanstack/react-query'
import type { ResourceView } from '../../../../contexts/account/contracts/client'
import { run } from '../../../../routes/functions/account/all/list-global-resources.functions'
import { resourceListKey } from '../query-keys'

/** Same authorized page for list, preview and current bounded observations. */
export function useGlobalResourcePage(subject: string, view: ResourceView, cursor?: string) {
  const key = resourceListKey(subject, view, cursor)
  const query = useQuery({
    staleTime: 0,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
    queryKey: key,
    queryFn: async ({ signal }) => {
      const result = await run({ data: { subject, ...view, cursor }, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })
  return query
}
