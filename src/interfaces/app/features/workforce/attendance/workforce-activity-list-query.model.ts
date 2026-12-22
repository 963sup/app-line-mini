import { queryOptions } from '@tanstack/react-query'
import { repositoryActivity } from '../../../../../contexts/operations/adapters/inbound/functions/workforce/activity/repository-activity.functions'
import { useView, workforceKeys } from '../workforce-operations.model'

/** Share a list only when viewer, repository, session and every filter match. */
export function activityListOptions(
  subject: string,
  ownerId: string,
  repositoryId: string,
  filters: { member?: string; from?: number; until?: number },
  sessionId?: string,
) {
  const { prefix, data } = workforceKeys.activityScope(subject, ownerId, repositoryId)
  return queryOptions({
    queryKey: [...prefix, sessionId ?? null, filters],
    queryFn: ({ signal }) =>
      repositoryActivity({
        signal,
        data: {
          action: 'list',
          sessionId,
          ...filters,
          ...data,
        },
      }),
  })
}

/** Check-in controls and quick actions always request the viewer's own sessions. */
export function useOwnParticipation(subject: string, ownerId: string, repositoryId: string) {
  return useView(
    'activity',
    activityListOptions(subject, ownerId, repositoryId, { member: subject }),
  )
}
