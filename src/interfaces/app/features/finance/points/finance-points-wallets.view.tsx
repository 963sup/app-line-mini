import { useQuery } from '@tanstack/react-query'
import { run } from '../../../../../contexts/operations/adapters/inbound/functions/resource/financial/points/points.functions'
import { pointsScope } from '../finance-query-keys.model'

/** The personal page owns discovery. The header only observes its result for the default issuer. */
export function usePointsWallets(subject: string, mode: 'load' | 'observe' | 'off') {
  return useQuery({
    enabled: mode === 'load',
    subscribed: mode !== 'off',
    queryKey: [...pointsScope(subject), 'wallets'],
    queryFn: async ({ signal }) => {
      const result = await run({ signal, data: { action: 'list', expectedSubject: subject } })
      if (result.status !== 'ok' || !('enterpriseIds' in result)) throw result
      return result
    },
  })
}
