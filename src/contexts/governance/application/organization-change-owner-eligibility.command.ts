import { changeDisclosure } from '../domain/organization-membership-disclosure.policy.ts'
import type { TeamManagement } from '../ports/outbound/organization-manage-teams.out-port.ts'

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
