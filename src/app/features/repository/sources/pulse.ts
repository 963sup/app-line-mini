import { repositoryKeys } from '../query-keys'
import { readPulse } from '../../../../routes/functions/repository/pulse/read-pulse.functions'
import { queryOptions } from '@tanstack/react-query'

export function pulseOptions(subject: string, ownerId: string, repositoryId: string, days: 7 | 30) {
  const queryKey = [...repositoryKeys.pulse(subject, ownerId, repositoryId), days]
  return queryOptions({
    queryKey,
    queryFn: async ({ signal }) => {
      const result = await readPulse({ data: { subject, repositoryId, days }, signal })
      if (result.status !== 'ok') throw result
      return result.pulse
    },
  })
}
