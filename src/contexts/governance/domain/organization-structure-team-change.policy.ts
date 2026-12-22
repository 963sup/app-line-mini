import { reviewParent } from './organization-structure-parent-review.policy.ts'
import { permitsOwnerAction } from './organization-ownership.policy.ts'
import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'
import { changeEnterpriseAffiliation } from './organization-structure-affiliation.policy.ts'
import { governedAccountKind } from './organization-account-governance-namespace.vo.ts'
import { maintainsTeam } from './organization-membership.aggregate.ts'
import { changeTeams } from './organization-account-team.aggregate.ts'
import type { TeamChange } from './organization-account-team.aggregate.ts'
import type {
  AffiliationChange,
  EnterpriseAffiliation,
} from './organization-structure-affiliation.policy.ts'

import type { Team } from './organization-account-team.entity.ts'
import type { GovernedAccount } from './organization-account-governed-account.entity.ts'

export type TeamStructure = Pick<EnterpriseAffiliation, 'enterpriseId' | 'linkedTeams'> & {
  membersCanCreateTeams?: boolean
  publicMembers?: Array<string>
  teams?: Array<Team>
}
/** Team and affiliation changes share the owning account version. */
export type TeamCommand = { accountId: string; expectedVersion: number } & (
  | {
      action: 'repository-default'
      teamId: string
      defaultRepositoryRole: 'read' | 'write' | 'admin'
    }
  | { action: 'creation-policy'; membersCanCreateTeams: boolean }
  | {
      action: 'set-parent'
      teamId: string
      parentTeamId: string
      review: 'request' | 'approve' | 'reject' | 'cancel'
    }
  | { action: 'rename'; teamId: string; name: string; description?: string; notifications: boolean }
  | TeamChange
  | AffiliationChange
)

type Restrict = (subject: string, state: GovernedAccount) => boolean
type Decision =
  | { status: 'forbidden' | 'invalid' | 'conflict' | 'not-found' }
  | { status: 'remove'; id: string; teams: Array<Team> }
  | { status: 'save'; patch: TeamStructure; guard?: { id: string; version: number } }
type EnterpriseCheck = {
  status: 'enterprise'
  enterpriseId: string
  change: AffiliationChange
  stale: boolean
}

/** Local edits are decided entirely from one roster. A linked-team operation also needs current enterprise authority. */
export function decideTeamChange(
  state: GovernedAccount,
  subject: string,
  input:
    | Exclude<TeamCommand, { action: 'create' }>
    | (Extract<TeamCommand, { action: 'create' }> & { incarnation: string }),
  restrict?: Restrict,
): Decision | EnterpriseCheck {
  const { accountId, expectedVersion } = input
  const owner = permitsOwnerAction(subject, state, restrict)
  if (!owner && restrict && permitsOwnerAction(subject, state)) return { status: 'forbidden' }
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
    return { status: 'save', patch: { teams } }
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
  if (input.action === 'repository-default') {
    if (!owner || state.kind !== 'Organization') return { status: 'forbidden' }
    const local = state.teams?.find((t) => t.id === input.teamId && t.ownerAccountId === accountId)
    if (!local || !['read', 'write', 'admin'].includes(input.defaultRepositoryRole))
      return { status: 'invalid' }
    patch = {
      teams: state.teams?.map((t) =>
        t === local ? { ...t, defaultRepositoryRole: input.defaultRepositoryRole } : t,
      ),
    }
  } else if (input.action === 'creation-policy') {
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
      input.action === 'create' ? { ...input, creator: subject } : input,
    )
    if (decision.status !== 'ok') return { status: decision.status }
    if (input.action === 'delete')
      return { status: 'remove', id: input.teamId, teams: decision.teams }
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
    return { status: 'enterprise', enterpriseId, change: input, stale }
  }
  return { status: 'save', patch }
}

/** Never disclose a stale link before establishing enterprise ownership. Guard both snapshots on commit. */
export function decideTeamLink(
  state: GovernedAccount,
  subject: string,
  check: EnterpriseCheck,
  enterprise: GovernedAccount | undefined,
  restrict?: Restrict,
): Decision {
  const { enterpriseId, change, stale } = check
  if (
    enterprise?.id !== enterpriseId ||
    enterprise.kind !== 'Enterprise' ||
    !permitsOwnerAction(subject, enterprise, restrict)
  )
    return { status: 'forbidden' }
  if (stale) return { status: 'conflict' }
  const decision = changeEnterpriseAffiliation(state, enterpriseId, enterprise.teams ?? [], change)
  if (decision.status !== 'ok') return { status: decision.status }
  return {
    status: 'save',
    patch: decision.patch,
    guard: { id: enterpriseId, version: enterprise.version },
  }
}
