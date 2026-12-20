import { governedAccountKind } from './organization-account-governance-namespace.vo.ts'
import { permitsTeamParent, reparentTeam } from './organization-structure-hierarchy.policy.ts'
import type { Team } from './organization-account-team.entity.ts'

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
