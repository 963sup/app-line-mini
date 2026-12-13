import { useQuery } from '@tanstack/react-query'
import type { ResourceView } from '../../../../contexts/explore/contracts/client'
import { run } from '../../../../routes/functions/explore/all/list-global-resources.functions'
import { resourceListKey } from '../query-keys'

/** Same authorized page for list, preview and current bounded observations. */
export function useGlobalResourcePage(subject: string, view: ResourceView, cursor?: string) {
  return useQuery({
    refetchOnMount: 'always',
    queryKey: resourceListKey(subject, view, cursor),
    queryFn: async ({ signal }) => {
      const result = await run({ data: { subject, ...view, cursor }, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })
}
