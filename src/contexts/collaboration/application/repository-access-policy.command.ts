import type { NamedAccessCommand } from '../ports/outbound/repository-named-access.out-port.ts'
import type {
  ChangeTeamGrant,
  OrganizationAccessRequest,
  SetBasePermission,
} from '../ports/inbound/repository-access-policy.in-port.ts'
import type { RepositoryRole } from '../contracts/repository-public.api.ts'
import type { ManageRepositoryAccess } from '../ports/outbound/repository-manage-access.out-port.ts'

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

/** Preserve the separate authorization paths for repository grants and organization governance. */
export async function manageRepositoryAccess<TResult>(
  subject: string,
  input: NamedAccessCommand | OrganizationAccessRequest,
  ports: {
    named: (actor: string, command: NamedAccessCommand) => Promise<TResult>
    organization: (actor: string, organizationId: string) => ManageRepositoryAccess
  },
) {
  if ('ownerId' in input) return ports.named(subject, input)
  const store = ports.organization(subject, input.organizationId)
  switch (input.action) {
    case 'inspect':
      return readAccessPolicy(input.repositoryId, store)
    case 'set-base':
      return setBasePermission(input, store)
    case 'grant':
      return grantTeamAccess(input, store)
    case 'revoke':
      return revokeTeamAccess(input, store)
  }
}

/** Redeem within IAM's attempt. A role-less invitation grants summary access without changing roles. */
export function applyInvitationGrant<TResult>(
  inviter: string,
  invitation: {
    ownerId: string
    repositoryId: string
    uid: string
    version: number
    role?: RepositoryRole
  },
  apply: (actor: string, command: NamedAccessCommand) => Promise<TResult>,
) {
  const { ownerId, repositoryId, uid, version, role } = invitation
  const target = { ownerId, repositoryId, uid, version }
  return apply(
    inviter,
    role ? { ...target, action: 'set-role', role } : { ...target, action: 'grant-direct' },
  )
}
