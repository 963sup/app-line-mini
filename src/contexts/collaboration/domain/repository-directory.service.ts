type DirectoryAccess = {
  canRead: boolean
  summaryOnly: boolean
  owner: boolean
  canWrite: boolean
  canManageAccess: boolean
  maintainRole: boolean
  canMaintain: boolean
}

export function canListRepository(permission: Pick<DirectoryAccess, 'canRead' | 'summaryOnly'>) {
  return permission.canRead || permission.summaryOnly
}

/** A direct summary grant never discloses an activity time, precise location or private cache discriminator. */
export function repositoryDisclosure(
  permission: DirectoryAccess,
  projection: 'summary' | 'directory' | 'activity',
  single: boolean,
) {
  if (!canListRepository(permission)) return
  const directory = projection === 'directory'
  return {
    directory,
    // Directory hints only. An admin of an archived repository retains access settings, never write access.
    capabilities:
      directory && permission.canRead
        ? {
            ownerSettings: permission.owner,
            canWrite: permission.canWrite,
            canManageAccess: permission.canManageAccess,
            canMaintainSettings: permission.canManageAccess || permission.canMaintain,
          }
        : undefined,
    viewGeneration: directory && single && permission.canRead,
    collaborationRole:
      directory && !permission.owner && (permission.canWrite || permission.canManageAccess),
    addressCenter: directory && permission.canRead,
    modifiedAt: projection === 'activity' && permission.canRead,
    governanceVersion: directory && permission.maintainRole,
  }
}

export function compareRepositoryNames(a: { name: string }, b: { name: string }) {
  return a.name.toLowerCase().localeCompare(b.name.toLowerCase())
}

/** Derive the profile lookup set and displayed sources solely from current grants. */
export function repositoryCollaborators<TRole extends string, TSource extends { source: string }>(
  current: { directReaders?: Array<string>; directRoles?: Array<{ uid: string }>; ownerId: string },
  members: ReadonlyArray<string> | undefined,
  permission: (uid: string) => {
    role: TRole | undefined
    sources: Array<TSource>
    outsideCollaborator: boolean
  },
) {
  const candidates = new Set([
    ...(current.directRoles ?? []).map((grant) => grant.uid),
    ...(members ?? [current.ownerId]),
  ])
  const effectiveAccess = [...candidates].sort().flatMap((uid) => {
    const { role, sources, outsideCollaborator } = permission(uid)
    return role ? [{ uid, role, sources, outsideCollaborator }] : []
  })
  const collaborators = effectiveAccess.map((entry) => entry.uid)
  const directReaders = current.directReaders ?? []
  return {
    directReaders,
    collaborators,
    effectiveAccess,
    outsideCollaborators: effectiveAccess
      .filter((entry) => entry.outsideCollaborator)
      .map((entry) => entry.uid),
    alsoHasAccess: directReaders.filter((uid) => collaborators.includes(uid)),
    owners: effectiveAccess
      .filter((entry) => entry.sources.some((source) => source.source === 'owner'))
      .map((entry) => entry.uid),
  }
}
