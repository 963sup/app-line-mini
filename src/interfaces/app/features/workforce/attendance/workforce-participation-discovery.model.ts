import { useWorkforce } from '../workforce-query-keys.model'
import { activityListOptions } from './workforce-activity-list-query.model'
import { readOwnActiveActivity } from '../../../../../contexts/operations/adapters/inbound/functions/workforce/activity/read-own-active.functions'
import { listEligibleActivities } from '../../../../../contexts/operations/adapters/inbound/functions/workforce/activity/list-eligible.functions'

export function useParticipationDiscovery(subject: string, readActive: boolean) {
  const { sources, useView } = useWorkforce()
  const active = useView('activity', {
    queryKey: sources.activeParticipation(subject),
    enabled: readActive,
    queryFn: ({ signal }) => readOwnActiveActivity({ data: {}, signal }),
  })
  const eligible = useView('activity', {
    queryKey: sources.eligibleParticipation(subject),
    queryFn: ({ signal }) => listEligibleActivities({ data: {}, signal }),
  })
  return { active, eligible }
}

export function useOwnParticipation(subject: string, ownerId: string, repositoryId: string) {
  return useWorkforce().useView(
    'activity',
    activityListOptions(subject, ownerId, repositoryId, { member: subject }),
  )
}
