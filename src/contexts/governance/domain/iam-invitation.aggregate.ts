import type { RepositoryRole } from './iam-authorization-role.vo.ts'

export type InvitationTarget = Readonly<{ ownerId: string; repositoryId?: string }>
export type InvitationState = 'pending' | 'accepted' | 'revoked' | 'failed' | 'expired'
export type AccessInvitation = InvitationTarget &
  Readonly<{
    uid: string
    role?: RepositoryRole
    viaLink?: true
    inviter: string
    attempt: string
    createdAt: number
    expiresAt: number
    updatedAt: number
    ownerGeneration: number
    state: InvitationState
    reason?: string
  }>
export function invitationState(invitation: AccessInvitation, now: number): InvitationState {
  return invitation.state === 'pending' && invitation.expiresAt <= now
    ? 'expired'
    : invitation.state
}
export function hasInvitationAuthority<T extends { generation: number; archived: boolean }>(
  invitation: AccessInvitation,
  authority: T | undefined,
): authority is T {
  return (
    authority !== undefined &&
    !authority.archived &&
    authority.generation === invitation.ownerGeneration
  )
}
export function newInvitation(
  target: InvitationTarget,
  uid: string,
  inviter: string,
  attempt: string,
  createdAt: number,
  ownerGeneration: number,
): AccessInvitation {
  return {
    ...target,
    uid,
    inviter,
    attempt,
    createdAt,
    updatedAt: createdAt,
    expiresAt: createdAt + 7 * 24 * 60 * 60 * 1000,
    state: 'pending',
    ownerGeneration,
  }
}
