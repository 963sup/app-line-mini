import { governedAccountKind } from '../../../../organization/contracts/index.ts'
import { hasInvitationAuthority, invitationState } from '../../../domain/invitation/invitation.ts'
import type { AccessInvitation } from '../../../domain/invitation/invitation.ts'
import type { InvitationQuery } from '../../ports/in/grant/invitations.ts'
import type { InvitationDirectory } from '../../ports/out/grant/invitation-transaction.ts'
import { invitationAuthority, invitationRoster } from '../../services/grant/invitation-authority.ts'

/** Project the inbox or governance view from current facts. Never grant access from a listed row. */
export async function readInvitations(
  subject: string,
  inputQuery: InvitationQuery,
  sources: InvitationDirectory,
  now: number,
) {
  // The read snapshot is shared by viewer, issuers and collaborator projection.
  // Never cache permissions or carry facts into a later query or grant attempt.
  const accounts = new Map<string, ReturnType<InvitationDirectory['ownership']>>()
  const snapshot = {
    userExists: sources.userExists,
    inspect: sources.inspect,
    ownership(id: string) {
      const facts = accounts.get(id) ?? sources.ownership(id)
      accounts.set(id, facts)
      return facts
    },
  }
  const rows: Array<{
    id: string
    invitation: AccessInvitation
    canAccept: boolean
    targetName?: string
  }> = []
  const outsiders = new Map<
    string,
    Array<{ ownerId: string; repositoryId: string; canManage: boolean }>
  >()
  async function collect(field: 'uid' | 'ownerId', id: string, repositoryId?: string) {
    for (const { id: key, invitation } of await sources.list(field, id)) {
      if (invitation[field] !== id) continue
      if (repositoryId && invitation.repositoryId !== repositoryId) continue
      const state = invitationState(invitation, now)
      const currentAuthority =
        state === 'pending' && !invitation.viaLink && invitation.uid
          ? await invitationAuthority(snapshot, invitation.inviter, invitation)
          : undefined
      const canAccept =
        hasInvitationAuthority(invitation, currentAuthority) &&
        (await sources.userExists(invitation.uid))
      rows.push({
        canAccept,
        ...(canAccept && currentAuthority.name ? { targetName: currentAuthority.name } : {}),
        id: key,
        invitation: { ...invitation, state },
      })
    }
  }
  if (inputQuery.view === 'inbox') await collect('uid', subject)
  else {
    const { target } = inputQuery
    const viewer = await invitationAuthority(snapshot, subject, target)
    if (!viewer) return { status: 'forbidden' } as const
    const ids = [target.ownerId]
    if (!target.repositoryId && governedAccountKind(target.ownerId) === 'Enterprise')
      ids.push(
        ...(await sources.organizations(target.ownerId)).filter(
          (id) => governedAccountKind(id) === 'Organization',
        ),
      )
    for (const ownerId of ids) {
      await collect('ownerId', ownerId, target.repositoryId)
      if (target.repositoryId || governedAccountKind(ownerId) !== 'Organization') continue
      const org =
        ownerId === target.ownerId
          ? viewer.roster
          : await invitationRoster(snapshot, subject, ownerId)
      if (!org) continue
      const members = new Set(org.members)
      for (const repo of await sources.collaborators(ownerId)) {
        for (const uid of repo.collaborators) {
          if (members.has(uid)) continue
          const currentSources = outsiders.get(uid) ?? []
          currentSources.push({
            ownerId,
            repositoryId: repo.repositoryId,
            canManage: org.canManage,
          })
          outsiders.set(uid, currentSources)
        }
      }
    }
  }
  const outside = await Promise.all(
    [...outsiders].map(async ([uid, itemSources]) =>
      (await sources.userExists(uid)) ? [{ uid, sources: itemSources }] : [],
    ),
  )
  return {
    status: 'ok',
    rows: rows.sort((a, b) => b.invitation.updatedAt - a.invitation.updatedAt),
    outside: outside.flat(),
  } as const
}
