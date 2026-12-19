import { disclosedRoster } from '../../../domain/membership/disclosure.ts'
import { governedAccountKind } from '../../../domain/account/governance-namespace.ts'
import type { TeamMembershipStore } from '../../ports/out/membership/change-team-membership.ts'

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
