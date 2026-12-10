import type { AchievementRun } from '../../../../contracts/index.ts'

export type LoadActionRuns = (
  subject: string,
  query: { ownerId: string; repositoryId: string; runId: string | null; workflows: string[] },
) => Promise<AchievementRun[] | undefined>
