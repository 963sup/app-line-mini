import * as m from '@/app/i18n/generated/messages.js'
import { useQuery } from '@tanstack/react-query'
import { run } from '../../../routes/functions/points/points/points.functions'
import { pointsScope } from './query-keys'
import { failureText } from '@/app/feedback/failure-text'

/** Discovery is scoped to the authenticated holder; historical enterprise wallets remain discoverable. */
export function usePointsWallets(subject: string) {
  return useQuery({
    queryKey: [...pointsScope(subject), 'wallets'],
    queryFn: async () => {
      const result = await run({ data: { action: 'list', expectedSubject: subject } })
      if (result.status !== 'ok' || !('enterpriseIds' in result)) throw result
      return result
    },
  })
}

/** Direct Playground operation for the holder's own wallet discovery. */
export function PointsWalletList({ subject }: { subject: string }) {
  const query = usePointsWallets(subject)
  if (query.isPending) return <p role="status">{m.loading_points_account()}</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  return (
    <ul>
      {[...query.data.enterpriseIds, ...query.data.legacyOrganizationIds].map((id) => (
        <li key={id}>{id}</li>
      ))}
    </ul>
  )
}
