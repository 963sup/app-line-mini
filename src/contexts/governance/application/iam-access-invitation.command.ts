import { governedAccountKind } from '../contracts/organization-public.api.ts'
import {
  hasInvitationAuthority,
  invitationState,
  newInvitation,
} from '../domain/iam-invitation.aggregate.ts'
import type { AccessInvitation } from '../domain/iam-invitation.aggregate.ts'
import type { InvitationCommand } from '../ports/inbound/iam-invitations.in-port.ts'
import { invitationAuthority } from './iam-invitation-authority.service.ts'
import type { InvitationTransaction } from '../ports/outbound/iam-invitation-transaction.out-port.ts'

/** Recheck current authority inside the grant transaction. A replay cannot grant twice. */
export async function changeAccessInvitation(
  subject: string,
  command: InvitationCommand,
  snapshot: AccessInvitation | undefined | (() => Promise<AccessInvitation | undefined>),
  now: number,
  ports: InvitationTransaction,
) {
  const current = typeof snapshot === 'function' ? await snapshot() : snapshot
  function record(value: AccessInvitation, previous?: AccessInvitation) {
    ports.record(value, previous)
    ports.publishAccessChange(value.ownerId)
    if (value.uid && value.reason !== 'recipient-unregistered') ports.publishAccessChange(value.uid)
  }
  function fail(invitation: AccessInvitation) {
    record({
      ...invitation,
      state: 'failed',
      updatedAt: now,
      reason: 'authority-or-target-changed',
    })
  }
  async function grant(value: AccessInvitation, version: number) {
    if (!value.repositoryId) return ports.joinAccount(value.ownerId, value.uid, version)
    return (await ports.acceptRepository(value, value.repositoryId, version)).status === 'ok'
  }
  if (command.action === 'create-link') {
    const auth = await invitationAuthority(ports, subject, command.target)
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
    record({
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
    const auth = await invitationAuthority(ports, current.inviter, current)
    if (!auth) return { status: 'conflict' } as const
    if (!hasInvitationAuthority(current, auth)) {
      if (command.action === 'redeem-link') fail(current)
      return { status: 'conflict' } as const
    }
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
    if (!(await grant(claimed, auth.version))) return { status: 'conflict' } as const
    record({ ...claimed, state: 'accepted', updatedAt: now })
    return {
      status: 'ok',
      accepted: true,
      ownerId: current.ownerId,
      repositoryId: current.repositoryId,
    } as const
  }
  if (command.action === 'send') {
    const { target, attempt, uid } = command
    const auth = await invitationAuthority(ports, subject, target)
    if (!auth || auth.archived || uid === target.ownerId) return { status: 'forbidden' } as const
    if (
      command.role &&
      (!target.repositoryId ||
        !ports.permitsDirectRole(
          governedAccountKind(target.ownerId) === 'Organization',
          command.role,
        ))
    )
      return { status: 'invalid' } as const
    if (current?.attempt === attempt)
      return { status: current.role === command.role ? 'ok' : 'conflict' } as const
    if (
      current?.attempt !== command.previous ||
      (current && invitationState(current, now) === 'pending')
    )
      return { status: 'conflict' } as const
    if (await ports.usedAttempt(attempt)) return { status: 'conflict' } as const
    let invite = newInvitation(target, uid, subject, attempt, now, auth.generation)
    if (command.role) invite = { ...invite, role: command.role }
    if (!(await ports.userExists(uid))) {
      invite = { ...invite, state: 'failed', reason: 'recipient-unregistered' }
    }
    record(invite, current)
    return { status: 'ok' } as const
  }
  if (!current || (command.action === 'accept' && current.uid !== subject))
    return { status: 'forbidden' } as const
  if (command.action === 'revoke' && !(await invitationAuthority(ports, subject, current)))
    return { status: 'forbidden' } as const
  if (command.attempt !== current.attempt) return { status: 'conflict' } as const
  const finalState = command.action === 'accept' ? 'accepted' : 'revoked'
  const state = invitationState(current, now)
  if (state === finalState) return { status: 'ok' } as const
  if (state !== 'pending') return { status: 'conflict' } as const
  if (command.action === 'accept') {
    const auth = await invitationAuthority(ports, current.inviter, current)
    if (!hasInvitationAuthority(current, auth) || !(await ports.userExists(current.uid))) {
      fail(current)
      return { status: 'conflict' } as const
    }
    const granted = await grant(current, auth.version)
    if (!granted) return { status: 'conflict' } as const
  }
  record({ ...current, state: finalState, updatedAt: now })
  return { status: 'ok' } as const
}
