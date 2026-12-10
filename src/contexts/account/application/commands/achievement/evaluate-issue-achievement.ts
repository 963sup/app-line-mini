import { issueAchievement } from '../../../domain/achievement/issue-achievement.ts'
export function evaluateIssueAchievement(
  event: { actorId: string; completed: boolean; occurredAt: number },
  awardOnce: (
    uid: string,
    badge: 'first-completed-issue',
    earnedAt: number,
  ) => Promise<'earned' | 'already-earned'>,
) {
  const award = issueAchievement(event)
  if (!award) return 'not-applicable'
  return awardOnce(award.uid, award.badge, award.earnedAt)
}
