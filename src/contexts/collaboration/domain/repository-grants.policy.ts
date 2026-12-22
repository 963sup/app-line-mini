import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'

type TeamGrant<TRole> = { id: string; incarnation: string; role?: TRole }
type AccessState = { archived: boolean; accessVersion?: number }

export type DirectGrantIntent<TRole> = { uid: string; version: number } & (
  | { action: 'set-role'; role: TRole | null }
  | { action: 'grant-direct' | 'revoke-direct' }
  | { action: 'remove-collaborator' }
)

export function permitsDirectRole(organization: boolean, role: string | null) {
  return organization || role === 'write'
}

/** Grants require a current account. Removing a stale grant is legal even after archival or account deletion. */
export function changeDirectGrant<TRole extends string>(
  current: AccessState & {
    ownerId: string
    directRoles?: Array<{ uid: string; role: TRole }>
    directReaders?: Array<string>
  },
  command: DirectGrantIntent<TRole>,
  organization: boolean,
  userExists?: boolean,
) {
  const version = current.accessVersion ?? 0
  const grant =
    command.action === 'set-role' ? command.role !== null : command.action === 'grant-direct'
  if (version !== command.version || (current.archived && grant))
    return { status: 'conflict' } as const
  if (
    command.uid === current.ownerId &&
    (grant || command.action === 'set-role' || command.action === 'remove-collaborator')
  )
    return { status: 'invalid' } as const
  if (command.action === 'set-role' && grant && !permitsDirectRole(organization, command.role))
    return { status: 'invalid' } as const
  if (grant && userExists === undefined) return { status: 'check-user' } as const
  if (grant && !userExists) return { status: 'invalid' } as const
  if (command.action === 'set-role') {
    const prior = current.directRoles ?? []
    if ((prior.find((entry) => entry.uid === command.uid)?.role ?? null) === command.role)
      return { status: 'ok' } as const
    if (!canAdvanceVersion(version)) return { status: 'conflict' } as const
    const directRoles = prior.filter((entry) => entry.uid !== command.uid)
    if (command.role) directRoles.push({ uid: command.uid, role: command.role })
    return { status: 'ok', update: { directRoles, accessVersion: version + 1 } } as const
  }
  if (command.action === 'remove-collaborator') {
    const directReaders = (current.directReaders ?? []).filter((uid) => uid !== command.uid)
    const directRoles = (current.directRoles ?? []).filter((row) => row.uid !== command.uid)
    if (
      directReaders.length === (current.directReaders?.length ?? 0) &&
      directRoles.length === (current.directRoles?.length ?? 0)
    )
      return { status: 'ok' } as const
    if (!canAdvanceVersion(version)) return { status: 'conflict' } as const
    return {
      status: 'ok',
      update: { directReaders, directRoles, accessVersion: version + 1 },
    } as const
  }
  const prior = current.directReaders ?? []
  if (prior.includes(command.uid) === grant) return { status: 'ok' } as const
  if (!canAdvanceVersion(version)) return { status: 'conflict' } as const
  const directReaders = grant ? [...prior, command.uid] : prior.filter((uid) => uid !== command.uid)
  return { status: 'ok', update: { directReaders, accessVersion: version + 1 } } as const
}

/** Team identity includes its incarnation. An old revocation cannot remove a newly created team. */
export function changeRepositoryTeamGrant<TRole extends string>(
  repository: AccessState & { teamReads?: Array<TeamGrant<TRole>> },
  grant: TeamGrant<TRole>,
  action: 'grant' | 'revoke',
  expectedVersion?: number,
) {
  const version = repository.accessVersion ?? 0
  if (
    (expectedVersion !== undefined && expectedVersion !== version) ||
    (repository.archived && action === 'grant')
  )
    return
  const previous = repository.teamReads ?? []
  const existing = previous.find(
    (entry) => entry.id === grant.id && entry.incarnation === grant.incarnation,
  )
  if (
    action === 'revoke'
      ? !existing
      : existing && (existing.role ?? 'read') === (grant.role ?? 'read')
  )
    return 'replay' as const
  if (!canAdvanceVersion(version)) return
  const teamReads =
    action === 'grant'
      ? [...previous.filter((item) => item.id !== grant.id), grant]
      : previous.filter((item) => item.id !== grant.id || item.incarnation !== grant.incarnation)
  return { teamReads, accessVersion: version + 1 }
}

/** IAM scopes a linked enterprise team to this organization without changing its owner. */
export function repositoryTeamChange(
  organizationId: string,
  teamId: string,
  version: number,
  facts:
    | {
        version: number
        members: Array<string>
        teams?: Array<{
          id: string
          ownerAccountId: string
          grantScope?: string
          incarnation: string
        }>
      }
    | undefined,
  memberships: (uid: string) => ReadonlyMap<string, string>,
) {
  if (facts?.version !== version) return
  const team = facts.teams?.find(
    (entry) => entry.id === teamId && (entry.grantScope ?? entry.ownerAccountId) === organizationId,
  )
  if (!team?.incarnation) return
  const incarnation = team.incarnation
  return {
    id: team.id,
    incarnation,
    affected: facts.members.filter((uid) => memberships(uid).get(teamId) === incarnation),
  }
}

/** Ownership alone never substitutes for a scoped role or the requested version and generation. */
export function acceptsRepositoryScope(
  expected: { ownerId: string; ownerVersion: number | null; ownerGeneration?: number },
  actual: {
    ownerId: string
    ownerVersion: number | null
    ownerGeneration: number
    canMaintain: boolean
    writeRole: boolean
    canTriage: boolean
    canRead: boolean
  },
  required: 'read' | 'triage' | 'write' | 'maintain',
) {
  if (
    actual.ownerId !== expected.ownerId ||
    (expected.ownerVersion !== null && actual.ownerVersion !== expected.ownerVersion) ||
    (expected.ownerGeneration !== undefined && expected.ownerGeneration !== actual.ownerGeneration)
  )
    return false
  switch (required) {
    case 'maintain':
      return actual.canMaintain
    case 'write':
      return actual.writeRole
    case 'triage':
      return actual.canTriage
    case 'read':
      return actual.canRead
  }
}

/**
 * Project both management views from one account snapshot. A grant to a retired team
 * never applies to its successor.
 */
export function repositoryTeamDirectory(
  ownerId: string,
  roster: ReadonlyArray<{
    id: string
    name: string
    ownerAccountId: string
    grantScope?: string
    incarnation: string
  }> = [],
) {
  const teams = roster.filter(
    (team) => team.incarnation && (team.grantScope ?? team.ownerAccountId) === ownerId,
  )
  const incarnations = new Map(teams.map((team) => [team.id, team.incarnation]))
  function currentGrants<TRole extends string>(grants: ReadonlyArray<TeamGrant<TRole>> = []) {
    return grants.filter(
      (grant) => grant.incarnation && incarnations.get(grant.id) === grant.incarnation,
    )
  }
  return {
    teams: teams.map(({ id, name }) => ({ id, name })),
    currentGrants,
    assignedTeams<TRole extends string>(grants?: ReadonlyArray<TeamGrant<TRole>>) {
      const assigned = new Map<string, TeamGrant<TRole>>()
      for (const grant of currentGrants(grants)) {
        if (!assigned.has(grant.id)) assigned.set(grant.id, grant)
      }
      return teams.flatMap(({ id, name }) => {
        const grant = assigned.get(id)
        return grant ? [{ id, name, role: grant.role ?? ('read' as const) }] : []
      })
    },
  }
}
