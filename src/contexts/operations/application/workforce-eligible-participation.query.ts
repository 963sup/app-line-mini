import { participationAccess } from '../domain/workforce-attendance-check-in-access.policy.ts'
import type { Access, ActivityScope } from '../contracts/workforce-public.api.ts'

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

/** Discover candidates for the actor and current organizations in one snapshot.
 * A visible repository still requires authorization here and again at commit.
 */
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
  const { authorize } = ports
  const repositories = await Promise.all(
    groups.flat().map(async ({ ownerId, repositoryId, name }) => {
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
  return { status: 'ok', repositories: repositories.flat() } as const
}
