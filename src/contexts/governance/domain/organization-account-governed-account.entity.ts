import { repositoryTeamIncarnations } from './organization-structure-team-eligibility.policy.ts'
import { mayManageOwners } from './organization-ownership.policy.ts'
import { effectiveMaintainers, effectiveMembership } from './organization-membership.aggregate.ts'
import { canEstablishEnterprise } from './organization-account-organization.entity.ts'
import type { Team } from './organization-account-team.entity.ts'
import { governedAccountKind } from './organization-account-governance-namespace.vo.ts'
import type { Enterprise } from './organization-account-enterprise.entity.ts'
import type { Organization } from './organization-account-organization.entity.ts'
import type { User } from './organization-account-user.entity.ts'

/** Governance roots share ownership rules but have distinct legal state. */
export type GovernedAccount = Enterprise | Organization

/** Account identifies one of three source models, not a universal write aggregate. */
export type Account = User | GovernedAccount

/** Enterprise creation must start from an Organization; Organization starts independent. */
export function governanceCreationKind(
  id: string,
  organizationId?: string,
): GovernedAccount['kind'] | undefined {
  const kind = governedAccountKind(id)
  if (
    kind === 'Enterprise' &&
    organizationId &&
    governedAccountKind(organizationId) === 'Organization'
  )
    return kind
  if (kind === 'Organization' && organizationId === undefined) return kind
}

/**
 * A governance update may carry common facts, but only Organization owns
 * affiliation, enterprise team links and repository base permission.
 * The persistence adapter enforces this even for direct source writes.
 */
export function permitsGovernancePatch(account: GovernedAccount, patch: object): boolean {
  return (
    account.kind === 'Organization' ||
    ![
      'invitations',
      'enterpriseId',
      'enterpriseAffiliationVersion',
      'linkedTeams',
      'teamLinkVersions',
      'membersCanCreateTeams',
      'publicMembers',
      'repositoryBasePermission',
      'companyProfile',
    ].some((field) => Object.hasOwn(patch, field))
  )
}

const uuid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'
const ownerPattern = new RegExp('^(enterprise|organization):' + uuid + '$')
const teamPattern = new RegExp('^(enterprise|organization):' + uuid + '/' + uuid + '$')

export function isOwnerAccountId(value: unknown): value is string {
  return typeof value === 'string' && ownerPattern.test(value)
}

export function isOrganizationId(value: unknown): value is string {
  return isOwnerAccountId(value) && governedAccountKind(value) === 'Organization'
}

/** Validate the complete Enterprise identifier at a public boundary. */
export function isEnterpriseId(value: unknown): value is string {
  return isOwnerAccountId(value) && governedAccountKind(value) === 'Enterprise'
}

export function isTeamId(value: unknown): value is string {
  return typeof value === 'string' && teamPattern.test(value)
}

/** Direct membership and inherited Team access are separate. Only direct Owners may found an Enterprise. */
export function membershipDirectory(
  subject: string,
  direct: ReadonlyMap<string, GovernedAccount>,
  linked: Iterable<Organization>,
) {
  const visible = new Map(direct)
  for (const org of linked) {
    if (!org.enterpriseId || direct.has(org.id)) continue
    if (effectiveMembership(org, direct.get(org.enterpriseId)).members.includes(subject))
      visible.set(org.id, org)
  }
  return [...visible.values()]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((current) => ({
      id: current.id,
      kind: current.kind,
      memberId: subject,
      ...(direct.has(current.id) && mayManageOwners(subject, current) && { isOwner: true }),
      enterpriseId: current.enterpriseId,
      name: current.name || current.id,
      ...(!direct.has(current.id) && { viaEnterpriseTeam: true }),
      ...(current.kind === 'Organization' &&
        direct.has(current.id) && {
          teamCreationVersion: current.version,
          membersCanCreateTeams: current.membersCanCreateTeams !== false,
        }),
      canCreateEnterprise:
        current.kind === 'Organization' &&
        mayManageOwners(subject, current) &&
        canEstablishEnterprise(current),
    }))
}

export function retainedTeams(current: GovernedAccount, members: ReadonlyArray<string>) {
  return current.teams?.map((team) => ({
    ...team,
    ...(team.maintainers && {
      maintainers: effectiveMaintainers(team, members),
    }),
    members: team.members.filter((subject) => members.includes(subject)),
  }))
}

export function changedIds(before: Set<string>, after: Set<string>) {
  const ids = new Set([...before, ...after])
  for (const id of before) if (after.has(id)) ids.delete(id)
  return ids
}

/** Changed team membership invalidates linked accounts. A changed hierarchy can affect an unchanged roster. */
export function teamAccessChanges(current: GovernedAccount, teams: Array<Team>) {
  const previous = new Map(current.teams?.map((team) => [team.id, team]))
  const changed = []
  const affected = new Set<string>()
  let hierarchyChanged = false
  for (const team of teams) {
    const prior = previous.get(team.id)
    previous.delete(team.id)
    if (prior?.parentTeamId !== team.parentTeamId || prior?.incarnation !== team.incarnation)
      hierarchyChanged = true
    const before = new Set(prior?.members)
    const delta = changedIds(before, new Set(team.members))
    if (delta.size) changed.push(team.id)
    for (const uid of delta) affected.add(uid)
  }
  for (const removed of previous.values()) {
    changed.push(removed.id)
    for (const uid of removed.members) affected.add(uid)
  }
  // A reparent can change a descendant's grants with no roster delta.
  if (current.kind === 'Organization' && (hierarchyChanged || previous.size)) {
    const next = { ...current, teams }
    for (const uid of new Set(teams.flatMap((team) => team.members))) {
      if (affected.has(uid)) continue
      const before = repositoryTeamIncarnations(current.id, uid, current)
      const after = repositoryTeamIncarnations(current.id, uid, next)
      if (
        before.size !== after.size ||
        [...before].some(([id, version]) => after.get(id) !== version)
      )
        affected.add(uid)
    }
  }

  return { changed, affected }
}

/** A second team link may change visible teams even if membership is unchanged. */
export function accessChangeRecipients(
  current: GovernedAccount,
  patch: Pick<Organization, 'linkedTeams' | 'repositoryBasePermission'>,
  enterprise: GovernedAccount | undefined,
) {
  const recipients = new Set<string>()
  if (patch.linkedTeams && enterprise) {
    const changed = changedIds(new Set(current.linkedTeams), new Set(patch.linkedTeams))
    for (const team of enterprise.teams ?? []) {
      if (changed.has(team.id) && team.ownerAccountId === enterprise.id)
        for (const uid of team.members) recipients.add(uid)
    }
  }
  if (
    patch.repositoryBasePermission !== undefined &&
    patch.repositoryBasePermission !== current.repositoryBasePermission
  )
    for (const member of effectiveMembership(current, enterprise).members) recipients.add(member)

  return recipients
}
