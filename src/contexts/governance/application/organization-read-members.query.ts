import { disclosedRoster } from '../domain/organization-membership-disclosure.policy.ts'
import { governedAccountKind } from '../domain/organization-account-governance-namespace.vo.ts'
import type { TeamMembershipStore } from '../ports/outbound/organization-change-team-membership.out-port.ts'

export type MembersQuery = { accountId: string; teamId?: string }

export async function readMembers(
  subject: string,
  { accountId, teamId }: MembersQuery,
  read: TeamMembershipStore['read'],
) {
  if (!governedAccountKind(accountId)) return { status: 'forbidden' } as const
  const state = await read(accountId)
  if (state?.id !== accountId) return { status: 'forbidden' } as const

  return disclosedRoster(subject, state, teamId)
}
