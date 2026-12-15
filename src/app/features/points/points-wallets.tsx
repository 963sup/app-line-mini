import { useQuery } from '@tanstack/react-query'
import { run } from '../../../routes/functions/points/points/points.functions'
import { pointsScope } from './query-keys'

/** Discovery is scoped to the authenticated holder; historical enterprise wallets remain discoverable. */
export function usePointsWallets(subject: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: [...pointsScope(subject), 'wallets'],
    queryFn: async () => {
      const result = await run({ data: { action: 'list', expectedSubject: subject } })
      if (result.status !== 'ok' || !('enterpriseIds' in result)) throw result
      return result
    },
  })
}
