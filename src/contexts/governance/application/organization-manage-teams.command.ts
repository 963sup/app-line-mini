import { reviewParent } from '../domain/organization-structure-parent-review.policy.ts'
import { permitsOwnerAction } from '../domain/organization-ownership.model.ts'
import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'
import type { TeamCommand } from './organization-manage-teams.in-port.ts'
import { changeEnterpriseAffiliation } from '../domain/organization-structure-affiliation.model.ts'
import { governedAccountKind } from '../domain/organization-account-governance-namespace.model.ts'
import { maintainsTeam } from '../domain/organization-membership.model.ts'
import { changeTeams } from '../domain/organization-account-team.model.ts'
import type { TeamManagement, TeamStructure } from './organization-manage-teams.out-port.ts'

export async function manageTeams(
  subject: string,
  input: TeamCommand,
  services: TeamManagement,
): Promise<
  { status: 'ok'; version: number } | { status: 'forbidden' | 'conflict' | 'invalid' | 'not-found' }
> {
  const { accountId, expectedVersion } = input
  const state = await services.read(accountId)
  if (state?.id !== accountId) return { status: 'forbidden' }
  const owner = permitsOwnerAction(subject, state, services.mayManage)
  if (!owner && services.mayManage && permitsOwnerAction(subject, state))
    return { status: 'forbidden' }
  if (input.action === 'set-parent' && 'review' in input) {
    const teams = reviewParent(
      state,
      subject,
      owner,
      input.teamId,
      input.parentTeamId,
      input.review,
    )
    if (!teams) return { status: 'forbidden' }
    if (state.version !== expectedVersion || !canAdvanceVersion(expectedVersion))
      return { status: 'conflict' }
    return (await services.save(accountId, expectedVersion, { teams }))
      ? { status: 'ok', version: expectedVersion + 1 }
      : { status: 'conflict' }
  }
  const assignment = input.action === 'link' || input.action === 'unlink'
  const creating =
    input.action === 'create' &&
    state.kind === 'Organization' &&
    state.membersCanCreateTeams !== false &&
    state.members.includes(subject) &&
    (!input.parentTeamId || maintainsTeam(subject, state, input.parentTeamId))
  const managing =
    'teamId' in input &&
    maintainsTeam(subject, state, input.teamId) &&
    (input.action === 'rename' ||
      input.action === 'visibility' ||
      (input.action === 'set-parent' &&
        (input.parentTeamId === null || maintainsTeam(subject, state, input.parentTeamId))) ||
      (input.action === 'delete' &&
        !state.teams?.some((team) => team.parentTeamId === input.teamId)))
  if (!owner && !assignment && !creating && !managing) return { status: 'forbidden' }
  if (
    assignment &&
    (state.kind !== 'Organization' ||
      !state.enterpriseId ||
      state.enterpriseId !== input.teamId.split('/')[0])
  )
    return { status: 'forbidden' }
  const stale = state.version !== expectedVersion || !canAdvanceVersion(expectedVersion)
  if (!assignment && stale) return { status: 'conflict' }
  let patch: TeamStructure
  let guard: { id: string; version: number } | undefined
  if (input.action === 'creation-policy') {
    if (state.kind !== 'Organization' || typeof input.membersCanCreateTeams !== 'boolean')
      return { status: 'invalid' }
    patch = { membersCanCreateTeams: input.membersCanCreateTeams }
  } else if (
    input.action === 'create' ||
    input.action === 'set-parent' ||
    input.action === 'rename' ||
    input.action === 'delete' ||
    input.action === 'visibility'
  ) {
    const decision = changeTeams(
      accountId,
      state.teams ?? [],
      input.action === 'create'
        ? { ...input, creator: subject, incarnation: crypto.randomUUID() }
        : input,
    )
    if (decision.status !== 'ok') return { status: decision.status }
    if (input.action === 'delete')
      return (await services.removeTeam(accountId, expectedVersion, input.teamId, decision.teams))
        ? { status: 'ok', version: expectedVersion + 1 }
        : { status: 'conflict' }
    patch = {
      teams:
        input.action === 'rename' && 'notifications' in input
          ? decision.teams.map((team) =>
              team.id === input.teamId ? { ...team, notifications: input.notifications } : team,
            )
          : decision.teams,
    }
  } else {
    const enterpriseId = 'enterpriseId' in input ? input.enterpriseId : input.teamId.split('/')[0]
    if (state.kind !== 'Organization' || governedAccountKind(enterpriseId) !== 'Enterprise')
      return { status: 'invalid' }
    const enterprise = await services.read(enterpriseId)
    if (
      enterprise?.id !== enterpriseId ||
      enterprise.kind !== 'Enterprise' ||
      !permitsOwnerAction(subject, enterprise, services.mayManage)
    )
      return { status: 'forbidden' }
    if (stale) return { status: 'conflict' }
    guard = { id: enterpriseId, version: enterprise.version }
    const decision = changeEnterpriseAffiliation(state, enterpriseId, enterprise.teams ?? [], input)
    if (decision.status !== 'ok') return { status: decision.status }
    patch = decision.patch
  }
  return (await services.save(accountId, expectedVersion, patch, guard))
    ? { status: 'ok', version: expectedVersion + 1 }
    : { status: 'conflict' }
}
