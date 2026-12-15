import { issueAchievement } from '../../../domain/achievement/issue-achievement.ts'
/** Recheck that the recipient still has a profile in the award transaction. */
export async function evaluateIssueAchievement(
  event: { actorId: string; completed: boolean; occurredAt: number },
  profileExists: (uid: string) => Promise<boolean>,
  awardOnce: (
    uid: string,
    badge: 'first-completed-issue',
    earnedAt: number,
  ) => Promise<'earned' | 'already-earned'>,
) {
  const award = issueAchievement(event)
  if (!award || !(await profileExists(award.uid))) return 'not-applicable'
  return awardOnce(award.uid, award.badge, award.earnedAt)
}
