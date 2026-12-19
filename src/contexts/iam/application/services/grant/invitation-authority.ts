import { governedAccountKind } from '../../../domain/relationship/governance-namespace.ts'
import type { InvitationTarget } from '../../../domain/relationship/invitation.ts'
import { mayManageOwners } from '../../../domain/relationship/ownership.ts'
import type { InvitationSources } from '../../ports/out/grant/invitation-transaction.ts'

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
  if (!governedAccountKind(target.ownerId)) return
  const account = await sources.ownership(target.ownerId)
  if (account?.id === target.ownerId && mayManageOwners(subject, account))
    return { version: account.version, generation: 0, archived: false }
}
