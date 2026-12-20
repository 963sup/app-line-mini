import type { RepositoryEvent } from '../contracts/repository-public.api.ts'

type Activity = Pick<RepositoryEvent, 'type' | 'actorId'> & { ownerId?: string }

export function listRepositoryParticipants(
  activities: Iterable<Activity>,
  activitySessionVisible: (ownerId: string, actorId: string) => boolean,
) {
  const participants = new Set<string>()
  for (const event of activities) {
    if (!event.actorId) continue
    switch (event.type) {
      case 'issue.assigned':
      case 'issue.closed':
        participants.add(event.actorId)
        break
      case 'activity.checked-in':
      case 'activity.checked-out':
        if (event.ownerId && activitySessionVisible(event.ownerId, event.actorId))
          participants.add(event.actorId)
        break
    }
  }
  return [...participants].sort()
}
