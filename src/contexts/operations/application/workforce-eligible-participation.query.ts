import { participationAccess } from '../domain/workforce-attendance-check-in-access.policy.ts'
import type { Access, ActivityScope } from '../contracts/workforce-public.api.ts'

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

/** Reject foreign personal scopes before reading. Shared by group, personal and direct participation. */
export async function readParticipationAccess(
  subject: string,
  ownerId: string,
  isOrganization: (id: string) => boolean,
  permission: () => Promise<Parameters<typeof participationAccess>[2]>,
) {
  if (subject !== ownerId && !isOrganization(ownerId)) return
  return participationAccess(subject, ownerId, await permission())
}

/** Only the actor and their current organizations can contribute candidates to this snapshot. */
export async function listEligibleActivities(
  subject: string,
  ports: {
    memberships: () => Promise<ReadonlyArray<{ kind: string; id: string }>>
    visible: (ownerId: string) => Promise<ReadonlyArray<{ id: string; name: string }>>
    authorize: (target: ActivityScope) => Promise<Access | undefined>
  },
) {
  const memberships = await ports.memberships()
  const owners = new Set([
    subject,
    ...memberships.filter(({ kind }) => kind === 'Organization').map(({ id }) => id),
  ])
  const groups = await Promise.all(
    [...owners].map(async (ownerId) =>
      (await ports.visible(ownerId)).map(({ id, name }) => ({ ownerId, repositoryId: id, name })),
    ),
  )
  return {
    status: 'ok',
    repositories: await eligibleParticipation(groups.flat(), ports.authorize),
  } as const
}
