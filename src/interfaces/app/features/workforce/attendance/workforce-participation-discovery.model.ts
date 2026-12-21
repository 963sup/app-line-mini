import { useView, workforceKeys } from '../workforce-query-keys.model'
import { readOwnActiveActivity } from '../../../../../contexts/operations/adapters/inbound/functions/workforce/activity/read-own-active.functions'
import { listEligibleActivities } from '../../../../../contexts/operations/adapters/inbound/functions/workforce/activity/list-eligible.functions'

export function useParticipationDiscovery(subject: string, readActive: boolean) {
  const active = useView('activity', {
    queryKey: workforceKeys.activeParticipation(subject),
    enabled: readActive,
    queryFn: ({ signal }) => readOwnActiveActivity({ data: {}, signal }),
  })
  const eligible = useView('activity', {
    queryKey: workforceKeys.eligibleParticipation(subject),
    queryFn: ({ signal }) => listEligibleActivities({ data: {}, signal }),
  })
  return { active, eligible }
}
