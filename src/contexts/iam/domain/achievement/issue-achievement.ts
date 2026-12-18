/** Only an explicit completion qualifies. Other close reasons never earn the badge. */
export function issueAchievement(event: { actorId: string; reason: string; occurredAt: number }) {
  if (event.reason !== 'completed') return undefined
  return { uid: event.actorId, badge: 'first-completed-issue', earnedAt: event.occurredAt } as const
}
