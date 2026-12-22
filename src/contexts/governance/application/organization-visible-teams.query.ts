import {
  canEnterTeam,
  rosterAuthority,
} from '../domain/organization-membership-access-directory.policy.ts'
import { maintainsTeam } from '../domain/organization-membership.aggregate.ts'
import type { TeamManagement } from '../ports/outbound/organization-manage-teams.out-port.ts'
import type { TeamSummary } from '../contracts/organization-public.api.ts'

export async function visibleTeams(
  subject: string,
  accountId: string,
  read: TeamManagement['read'],
  restrictEntry?: (
    subject: string,
    selectedAccountMembers: Array<string>,
    owner: Array<string>,
    team: Array<string>,
  ) => boolean,
  onListed?: (name: string) => void,
): Promise<Array<TeamSummary>> {
  const selectedAccount = await read(accountId)
  if (selectedAccount?.id !== accountId || !selectedAccount.members.includes(subject)) return []
  const enterprise =
    selectedAccount.kind === 'Organization' &&
    selectedAccount.enterpriseId &&
    selectedAccount.linkedTeams?.length
      ? await read(selectedAccount.enterpriseId)
      : undefined
  const result: Array<TeamSummary> = []
  for (const owner of [
    selectedAccount,
    enterprise?.kind === 'Enterprise' && enterprise.id === selectedAccount.enterpriseId
      ? enterprise
      : undefined,
  ]) {
    if (!owner) continue
    const localOwner = owner === selectedAccount && rosterAuthority(subject, owner) === 'owner'
    const local =
      owner === selectedAccount && owner.kind === 'Organization'
        ? (owner.teams ?? []).filter((t) => t.ownerAccountId === owner.id && t.visible)
        : []
    const candidates = local.map(({ id, name }) => ({ id, name }))
    const requests = local.flatMap((child) => {
      const p = child.pendingParent
      if (!p || p.version !== owner.version) return []
      const parent = local.find((t) => t.id === p.parent)
      if (!parent) return []
      const cancel = p.by === subject
      return [
        {
          target: p.fromChild === cancel ? child.id : parent.id,
          review: {
            child: child.id,
            parent: parent.id,
            childName: child.name,
            parentName: parent.name,
            cancel,
          },
        },
      ]
    })
    for (const team of owner.teams ?? []) {
      if (team.ownerAccountId !== owner.id) continue
      if (owner !== selectedAccount && !selectedAccount.linkedTeams?.includes(team.id)) continue
      if (
        (localOwner ||
          canEnterTeam(subject, selectedAccount.members, owner.members, team.members)) &&
        (!restrictEntry ||
          restrictEntry(
            subject,
            [...selectedAccount.members],
            [...owner.members],
            [...team.members],
          ))
      )
        result.push({
          id: team.id,
          ...(owner === selectedAccount && {
            ...(team.createdAt !== undefined &&
              team.updatedAt !== undefined && {
                createdAt: team.createdAt,
                updatedAt: team.updatedAt,
                incarnation: team.incarnation,
              }),
            membersCount: new Set(team.members.filter((id) => owner.members.includes(id))).size,
          }),
          name: team.name,
          ...(team.notifications === false && { notifications: false }),
          ...(team.visible && local.length && (localOwner || maintainsTeam(subject, owner, team.id))
            ? {
                ...(!localOwner && { candidates }),
                reviews: requests.filter((r) => r.target === team.id).map((r) => r.review),
              }
            : {}),
          ...(team.defaultRepositoryRole && { defaultRepositoryRole: team.defaultRepositoryRole }),
          ...(team.description && { description: team.description }),
          ...(maintainsTeam(subject, owner, team.id) && { maintainerVersion: owner.version }),
          ...(team.visible === true && { visible: true }),
          ownerAccountId: team.ownerAccountId,
          parentTeamId: team.parentTeamId,
        })
      else if (owner === selectedAccount && team.visible === true) onListed?.(team.name)
    }
  }
  const visibleIds = new Set(result.map((team) => team.id))
  return result.map((team) =>
    team.parentTeamId && !visibleIds.has(team.parentTeamId)
      ? { ...team, parentTeamId: undefined }
      : team,
  )
}
