import {
  invitationState,
  hasInvitationAuthority,
  newInvitation,
  type AccessInvitation,
  type InvitationTarget,
} from '../../../domain/access-invitation/access-invitation.ts'
import type { InvitationCommand } from '../../../contracts/index.ts'
type InvitationAuthority = { name?: string; version: number; generation: number; archived: boolean }
type InvitationTransaction = {
  authority(subject: string, target: InvitationTarget): Promise<InvitationAuthority | undefined>
  userExists(uid: string): Promise<boolean>
  usedAttempt(attempt: string): Promise<boolean>
  record(invitation: AccessInvitation, previous?: AccessInvitation): void
  grant(invitation: AccessInvitation, version: number): Promise<boolean>
}

export async function changeAccessInvitation(
  subject: string,
  command: InvitationCommand,
  current: AccessInvitation | undefined,
  now: number,
  ports: InvitationTransaction,
) {
  if (command.action === 'create-link') {
    const auth = await ports.authority(subject, command.target)
    if (!command.target.repositoryId || !auth || auth.archived)
      return { status: 'forbidden' } as const
    if (current) {
      if (
        current.viaLink &&
        current.attempt === command.attempt &&
        current.inviter === subject &&
        current.repositoryId === command.target.repositoryId &&
        current.ownerId === command.target.ownerId &&
        invitationState(current, now) === 'pending'
      )
        return { status: 'ok' } as const
      return { status: 'conflict' } as const
    }
    ports.record({
      ...newInvitation(command.target, '', subject, command.attempt, now, auth.generation),
      viaLink: true,
    })
    return { status: 'ok' } as const
  }
  if (command.action === 'preview-link' || command.action === 'redeem-link') {
    if (!current?.viaLink || !current.repositoryId) return { status: 'forbidden' } as const
    if (current.state === 'accepted' && current.uid === subject)
      return {
        status: 'ok',
        accepted: true,
        ownerId: current.ownerId,
        repositoryId: current.repositoryId,
      } as const
    if (invitationState(current, now) !== 'pending') return { status: 'conflict' } as const
    const auth = await ports.authority(current.inviter, current)
    if (!hasInvitationAuthority(current, auth)) return { status: 'conflict' } as const
    if (command.action === 'preview-link')
      return {
        status: 'ok',
        ownerId: current.ownerId,
        repositoryId: current.repositoryId,
        name: auth.name ?? current.repositoryId,
        expiresAt: current.expiresAt,
      } as const
    if (
      subject === current.inviter ||
      subject === current.ownerId ||
      !(await ports.userExists(subject))
    )
      return { status: 'forbidden' } as const
    const claimed = { ...current, uid: subject }
    if (!(await ports.grant(claimed, auth.version))) return { status: 'conflict' } as const
    ports.record({ ...claimed, state: 'accepted', updatedAt: now })
    return {
      status: 'ok',
      accepted: true,
      ownerId: current.ownerId,
      repositoryId: current.repositoryId,
    } as const
  }
  if (command.action === 'send') {
    const { target, attempt, uid } = command
    const auth = await ports.authority(subject, target)
    if (!auth || auth.archived || uid === target.ownerId) return { status: 'forbidden' } as const
    if (
      command.role &&
      (!target.repositoryId ||
        (!target.ownerId.startsWith('organization:') && command.role !== 'write'))
    )
      return { status: 'invalid' } as const
    if (current?.attempt === attempt)
      return { status: current.role === command.role ? 'ok' : 'conflict' } as const
    if (
      current &&
      (current.attempt !== command.previous || invitationState(current, now) === 'pending')
    )
      return { status: 'conflict' } as const
    if (await ports.usedAttempt(attempt)) return { status: 'conflict' } as const
    const invite = newInvitation(target, uid, subject, attempt, now, auth.generation)
    if (command.role) invite.role = command.role
    if (!(await ports.userExists(uid))) {
      invite.state = 'failed'
      invite.reason = 'recipient-unregistered'
    }
    ports.record(invite, current)
    return { status: 'ok' } as const
  }
  if (!current || (command.action === 'accept' && current.uid !== subject))
    return { status: 'forbidden' } as const
  if (command.action === 'revoke' && !(await ports.authority(subject, current)))
    return { status: 'forbidden' } as const
  if (command.attempt !== current.attempt) return { status: 'conflict' } as const
  const finalState = command.action === 'accept' ? 'accepted' : 'revoked'
  const state = invitationState(current, now)
  if (state === finalState) return { status: 'ok' } as const
  if (state !== 'pending') return { status: 'conflict' } as const
  if (command.action === 'accept') {
    const auth = await ports.authority(current.inviter, current)
    if (!auth || !hasInvitationAuthority(current, auth) || !(await ports.userExists(current.uid))) {
      ports.record({
        ...current,
        state: 'failed',
        updatedAt: now,
        reason: 'authority-or-target-changed',
      })
      return { status: 'conflict' } as const
    }
    const granted = await ports.grant(current, auth.version)
    if (!granted) return { status: 'conflict' } as const
  }
  ports.record({ ...current, state: finalState, updatedAt: now })
  return { status: 'ok' } as const
}
