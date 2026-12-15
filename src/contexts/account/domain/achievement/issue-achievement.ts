export function issueAchievement(event: {
  actorId: string
  completed: boolean
  occurredAt: number
}) {
  if (!event.completed) return undefined
  return { uid: event.actorId, badge: 'first-completed-issue', earnedAt: event.occurredAt } as const
}
