import { queryOptions } from '@tanstack/react-query'
import { repositoryActivity } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/activity/repository-activity.functions'
import { repositoryKeys } from '../repository-query-keys.model'

/** Share a list only when viewer, repository, session and every filter match. */
export function activityListOptions(
  subject: string,
  ownerId: string,
  repositoryId: string,
  filters: { member?: string; from?: number; until?: number },
  sessionId?: string,
) {
  return queryOptions({
    queryKey: [
      ...repositoryKeys.activity(subject, ownerId),
      repositoryId,
      sessionId ?? null,
      filters,
    ],
    queryFn: ({ signal }) =>
      repositoryActivity({
        signal,
        data: {
          action: 'list',
          ownerId,
          repositoryId,
          expectedSubject: subject,
          sessionId,
          ...filters,
        },
      }),
  })
}
