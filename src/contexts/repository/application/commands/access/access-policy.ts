import type {
  BasePermission,
  ManageRepositoryAccess,
  RepositoryRole,
} from '../../ports/out/access/manage-access.ts'

export type SetBasePermission = { expectedVersion: number; permission: BasePermission }
export type ChangeTeamGrant = {
  expectedVersion: number
  repositoryId: string
  teamId: string
  role?: RepositoryRole
  accessVersion?: number
}

export async function readAccessPolicy(
  repositoryId: string | undefined,
  store: ManageRepositoryAccess,
) {
  const settings = await store.inspect(repositoryId)
  return settings ? { status: 'ok' as const, ...settings } : { status: 'forbidden' as const }
}

export async function setBasePermission(input: SetBasePermission, store: ManageRepositoryAccess) {
  const settings = await store.inspect()
  if (!settings) return { status: 'forbidden' as const }
  if (settings.version !== input.expectedVersion) return { status: 'conflict' as const }
  const changed = await store.setBase(input.expectedVersion, input.permission)
  return { status: changed ? ('ok' as const) : ('conflict' as const) }
}

export function grantTeamAccess(input: ChangeTeamGrant, store: ManageRepositoryAccess) {
  return changeTeamGrant(input, store, 'grant')
}

export function revokeTeamAccess(input: ChangeTeamGrant, store: ManageRepositoryAccess) {
  return changeTeamGrant(input, store, 'revoke')
}

async function changeTeamGrant(
  input: ChangeTeamGrant,
  store: ManageRepositoryAccess,
  change: 'grant' | 'revoke',
): Promise<{ status: 'ok' | 'forbidden' | 'conflict' | 'invalid' }> {
  const settings = await store.inspect(input.repositoryId)
  if (!settings) return { status: 'forbidden' }
  if (settings.version !== input.expectedVersion) return { status: 'conflict' }
  if (!settings.teams.some((team) => team.id === input.teamId)) return { status: 'invalid' }
  const changed = await store.teamRead(
    input.repositoryId,
    input.expectedVersion,
    input.teamId,
    change,
    input.role,
    input.accessVersion,
  )
  return { status: changed ? 'ok' : 'conflict' }
}
