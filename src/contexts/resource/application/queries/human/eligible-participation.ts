import type { Access, ActivityScope } from '../../../contracts/index.ts'

/** Return only currently actionable source candidates. Authorization is bound to the actor
 * and shared read snapshot; this is discovery, not a reservation or permission to commit.
 */
export async function eligibleParticipation(
  candidates: ReadonlyArray<ActivityScope & { name: string }>,
  authorize: (scope: ActivityScope) => Promise<Access | undefined>,
) {
  const results = await Promise.all(
    candidates.map(async ({ ownerId, repositoryId, name }) => {
      const access = await authorize({ ownerId, repositoryId })
      if (!access || access.archived) return []
      return [
        {
          ownerId,
          repositoryId,
          name,
          ownerGeneration: access.ownerGeneration,
          canManage: access.canManage,
        },
      ]
    }),
  )
  return results.flat()
}
