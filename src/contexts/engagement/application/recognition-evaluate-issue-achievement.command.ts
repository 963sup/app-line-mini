import { issueAchievement } from '../domain/recognition-achievement-issue-achievement.entity.ts'
/** Recheck that the recipient still has a profile in the award transaction. */
export async function evaluateIssueAchievement(
  event: Parameters<typeof issueAchievement>[0],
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
