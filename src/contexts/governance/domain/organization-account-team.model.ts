import { governedAccountKind } from './organization-account-governance-namespace.model.ts'
import { mayManageOwners } from './organization-ownership.model.ts'
import type { RepositoryLink } from './organization-structure-repository-links.model.ts'
import { permitsTeamParent, reparentTeam } from './organization-structure-hierarchy.model.ts'

/**
 * A Team is an entity of one Enterprise or Organization governance root.
 * Its incarnation distinguishes recreated teams for existing grants.
 */
export type Team = {
  id: string
  name: string
  description?: string
  maintainers?: Array<string>
  visible?: boolean
  ownerAccountId: string
  parentTeamId?: string
  members: Array<string>
  pendingParent?: { parent: string; by: string; fromChild: boolean; version: number }
  notifications?: boolean
  incarnation: string
}

/** Local structural edits of one governance root. Affiliation has its own two-root policy. */
export type TeamChange =
  | {
      action: 'create'
      teamId: string
      name: string
      description?: string
      visible?: boolean
      parentTeamId?: string
    }
  | { action: 'set-parent'; teamId: string; parentTeamId: string | null }
  | { action: 'rename'; teamId: string; name: string; description?: string }
  | { action: 'delete'; teamId: string }
  | { action: 'visibility'; teamId: string; visible: boolean }

/** Decide the next team roster from an authorized snapshot. The store still guards external links on deletion. */
export function changeTeams(
  accountId: string,
  teams: ReadonlyArray<Team>,
  change:
    | Exclude<TeamChange, { action: 'create' }>
    | (Extract<TeamChange, { action: 'create' }> & { creator: string; incarnation: string }),
): { status: 'ok'; teams: Array<Team> } | { status: 'invalid' | 'conflict' | 'not-found' } {
  const { teamId } = change
  const enterprise = governedAccountKind(accountId) === 'Enterprise'
  if (
    enterprise &&
    (change.action === 'create' || change.action === 'visibility') &&
    change.visible === false
  )
    return { status: 'invalid' }
  if (
    'description' in change &&
    change.description !== undefined &&
    (typeof change.description !== 'string' || change.description.trim().length > 512)
  )
    return { status: 'invalid' }
  if (change.action === 'create') {
    if (enterprise && teams.length >= 2500) return { status: 'invalid' }
    if (change.parentTeamId !== undefined && (!change.parentTeamId || !change.visible))
      return { status: 'invalid' }
    if (!teamId.startsWith(accountId + '/')) return { status: 'invalid' }
    if (teams.some((team) => team.id === teamId)) return { status: 'conflict' }
    if (change.parentTeamId && !permitsTeamParent(teams, accountId, teamId, change.parentTeamId))
      return { status: 'invalid' }
    return {
      status: 'ok',
      teams: [
        ...teams,
        {
          id: teamId,
          name: change.name,
          visible: enterprise || !!change.visible,
          ...(!enterprise && { maintainers: [change.creator] }),
          ...(change.description?.trim() && { description: change.description.trim() }),
          ownerAccountId: accountId,
          ...(change.parentTeamId && { parentTeamId: change.parentTeamId }),
          incarnation: change.incarnation,
          members: [change.creator],
        },
      ],
    }
  }
  if (change.action === 'set-parent') {
    const next = reparentTeam(teams, accountId, teamId, change.parentTeamId)
    return next ? { status: 'ok', teams: next } : { status: 'invalid' }
  }
  const target = teams.find((team) => team.id === teamId && team.ownerAccountId === accountId)
  if (!target) return { status: 'not-found' }
  if (change.action === 'delete') {
    const removed = new Set([teamId])
    if (!enterprise) {
      const children = new Map<string, Array<string>>()
      for (const item of teams) {
        if (item.ownerAccountId !== accountId || !item.parentTeamId) continue
        const ids = children.get(item.parentTeamId) ?? []
        ids.push(item.id)
        children.set(item.parentTeamId, ids)
      }
      for (const parent of removed) for (const id of children.get(parent) ?? []) removed.add(id)
    }
    return {
      status: 'ok',
      teams: teams.filter((item) => item.ownerAccountId !== accountId || !removed.has(item.id)),
    }
  }
  if (
    change.action === 'visibility' &&
    !change.visible &&
    (target.parentTeamId || teams.some((t) => t.parentTeamId === teamId))
  )
    return { status: 'invalid' }
  const update =
    change.action === 'visibility'
      ? { visible: change.visible }
      : {
          name: change.name,
          ...(change.description !== undefined && { description: change.description.trim() }),
        }
  return {
    status: 'ok',
    teams: teams.map((team) => (team === target ? { ...team, ...update } : team)),
  }
}

/** Never infer team disclosure from repository admin rights. */
export function disclosedTeams<T extends Pick<Team, 'ownerAccountId' | 'members' | 'visible'>>(
  subject: string,
  account?: {
    id: string
    members: Array<string>
    directOwners: Array<string>
    teams?: Array<T>
    repositoryLinks?: Array<RepositoryLink>
  },
) {
  if (!account?.members.includes(subject)) return []
  const owner = mayManageOwners(subject, account)
  const linked =
    account.repositoryLinks?.filter(
      (link) =>
        link.grantScope === account.id && (link.visible || link.members.includes(subject) || owner),
    ) ?? []
  return [
    ...linked,
    ...(account.teams?.filter(
      (team) =>
        team.ownerAccountId === account.id &&
        (team.visible === true || team.members.includes(subject) || owner),
    ) ?? []),
  ]
}

/** Reject malformed snapshots before deriving access. The account namespace owns the team kind. */
export function validTeamRoster(accountId: string, teams: Array<Team>): boolean {
  const enterprise = governedAccountKind(accountId) === 'Enterprise'
  const seen = new Set<string>()
  for (const team of teams) {
    if (
      team.ownerAccountId !== accountId ||
      !team.id.startsWith(accountId + '/') ||
      !team.incarnation ||
      seen.has(team.id)
    )
      return false
    seen.add(team.id)
    if (enterprise) {
      if (
        team.visible !== true ||
        team.parentTeamId !== undefined ||
        team.pendingParent !== undefined ||
        team.maintainers !== undefined
      )
        return false
    } else if (
      team.parentTeamId !== undefined &&
      (!team.visible ||
        !team.parentTeamId ||
        !permitsTeamParent(teams, accountId, team.id, team.parentTeamId))
    )
      return false
  }
  return true
}
