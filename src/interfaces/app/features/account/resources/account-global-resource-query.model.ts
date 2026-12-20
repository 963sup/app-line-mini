import { useQuery } from '@tanstack/react-query'
import type { ResourceView } from '../../../../../contexts/governance/contracts/iam-client.api'
import { run } from '../../../../../contexts/governance/adapters/inbound/functions/iam/all/list-global-resources.functions'
import { resourceListKey } from '../account-query-keys.model'

/** Same authorized page for list, preview and current bounded observations. */
export function useGlobalResourcePage(subject: string, view: ResourceView, cursor?: string) {
  const key = resourceListKey(subject, view, cursor)
  const query = useQuery({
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
