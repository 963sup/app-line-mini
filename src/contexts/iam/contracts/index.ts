/** Platform identities, resolved by the server. */
export type CanReadAccount = (principalId: string, accountId: string) => boolean

export interface MiniAppAccount {
  id: string
  displayName: string
  pictureUrl?: string
}

type InvitationResource = { ownerId: string; repositoryId?: string }
export type InvitationCommand =
  | {
      action: 'send'
      role?: RepositoryRole
      target: InvitationResource
      uid: string
      attempt: string
      previous?: string
    }
  | {
      action: 'create-link'
      target: { ownerId: string; repositoryId: string }
      token: string
      attempt: string
    }
  | { action: 'preview-link'; token: string }
  | { action: 'redeem-link'; token: string }
  | { action: 'accept' | 'revoke'; id: string; attempt: string }
export type InvitationQuery = { view: 'inbox' } | { view: 'governance'; target: InvitationResource }

export const repositoryRoles = ['read', 'triage', 'write', 'maintain', 'admin'] as const
export type RepositoryRole = (typeof repositoryRoles)[number]
export function isRepositoryRole(value: unknown): value is RepositoryRole {
  return repositoryRoles.some((role) => role === value)
}
