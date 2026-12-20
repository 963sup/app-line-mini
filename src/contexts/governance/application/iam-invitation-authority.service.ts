import { governedAccountKind, mayManageOwners } from '../contracts/organization-public.api.ts'
import type { InvitationTarget } from '../domain/iam-invitation.aggregate.ts'
import type { InvitationSources } from '../ports/outbound/iam-invitation-transaction.out-port.ts'

/** Enterprise oversight can reveal collaborators without granting local management. */
export async function invitationRoster(
  sources: InvitationSources,
  subject: string,
  ownerId: string,
) {
  if (!governedAccountKind(ownerId)) return
  const account = await sources.ownership(ownerId)
  if (account?.id !== ownerId) return
  return {
    version: account.version,
    members: account.members,
    canManage: mayManageOwners(subject, account),
  }
}

/** Re-evaluate the named actor against the target. Callers decide which states allow their action. */
export async function invitationAuthority(
  sources: InvitationSources,
  subject: string,
  target: InvitationTarget,
) {
  if (target.repositoryId) {
    const result = await sources.inspect(subject, target.ownerId, target.repositoryId)
    if (
      result.status !== 'ok' ||
      result.version === undefined ||
      result.ownerGeneration === undefined
    )
      return
    return {
      name: result.name,
      version: result.version,
      generation: result.ownerGeneration,
      archived: result.archived === true,
    }
  }
  const roster = await invitationRoster(sources, subject, target.ownerId)
  if (roster?.canManage) return { version: roster.version, generation: 0, archived: false, roster }
}
