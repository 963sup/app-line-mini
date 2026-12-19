import { canAdvanceVersion } from '../../../../../../core/resource/version.ts'
import type { TeamManagement } from '../../ports/out/team/manage-teams.ts'
import type { EligibilityCommand } from '../../ports/in/membership/change-owner-eligibility.ts'
import type { ChangeEligibility } from '../../ports/out/membership/change-owner-eligibility.ts'

/** Preserve the published revoke-owner alias while delegating its only transition to Account. */
export function changeOwnerEligibility(
  subject: string,
  input: EligibilityCommand,
  change: ChangeEligibility,
) {
  return change(subject, {
    ...input,
    action: input.action === 'revoke-owner' ? 'remove' : input.action,
  })
}

export async function setMembershipVisibility(
  subject: string,
  input: { accountId: string; expectedVersion: number; userId: string; visible: boolean },
  store: Pick<TeamManagement, 'read' | 'save'>,
) {
  const { accountId, expectedVersion } = input
  const state = await store.read(accountId)
  if (
    input.userId !== subject ||
    state?.id !== accountId ||
    state.kind !== 'Organization' ||
    !state.members.includes(subject)
  )
    return { status: 'forbidden' } as const
  if (state.version !== expectedVersion || !canAdvanceVersion(expectedVersion))
    return { status: 'conflict' } as const
  const publicMembers = new Set(state.publicMembers?.filter((uid) => state.members.includes(uid)))
  if (input.visible) publicMembers.add(subject)
  else publicMembers.delete(subject)
  return (await store.save(accountId, expectedVersion, { publicMembers: [...publicMembers] }))
    ? ({ status: 'ok', version: expectedVersion + 1 } as const)
    : ({ status: 'conflict' } as const)
}
