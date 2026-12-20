import { useRepository } from '../repository-use-repository.model'
import { activityListOptions } from '../sources/repository-activity-list-query.model'
import { readOwnActiveActivity } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/activity/read-own-active.functions'
import { listEligibleActivities } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/activity/list-eligible.functions'

export function useParticipationDiscovery(subject: string, readActive: boolean) {
  const { sources, useView } = useRepository()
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
  return useRepository().useView(
    'activity',
    activityListOptions(subject, ownerId, repositoryId, { member: subject }),
  )
}
