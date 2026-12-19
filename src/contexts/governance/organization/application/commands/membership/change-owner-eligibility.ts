import { changeDisclosure } from '../../../domain/membership/disclosure.ts'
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
  if (state?.id !== accountId) return { status: 'forbidden' } as const
  const decision = changeDisclosure(subject, state, input)
  if (decision.status !== 'ok') return decision
  return (await store.save(accountId, expectedVersion, { publicMembers: decision.publicMembers }))
    ? ({ status: 'ok', version: expectedVersion + 1 } as const)
    : ({ status: 'conflict' } as const)
}
