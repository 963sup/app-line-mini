import { updateTeamMembership } from '../../../domain/membership/team-membership.ts'
import { mayManageOwners } from '../../../domain/authorization/effective-owner.ts'
import type { TeamMembershipStore } from '../../ports/out/membership/change-team-membership.ts'

export type MembershipCommand = {
  action: 'grant' | 'revoke'
  accountId: string
  expectedVersion: number
  teamId: string
  userId: string
}
export async function changeTeamMembership(
  subject: string,
  input: MembershipCommand,
  store: TeamMembershipStore,
): Promise<{ status: 'ok'; version: number } | { status: 'forbidden' | 'conflict' | 'invalid' }> {
  const { accountId, expectedVersion, teamId, userId } = input
  const state = await store.read(accountId)
  if (!state || !mayManageOwners(subject, state)) return { status: 'forbidden' }
  if (state.version !== expectedVersion) return { status: 'conflict' }
  const next = updateTeamMembership(
    state.teams ?? [],
    accountId,
    state.members,
    input.action,
    teamId,
    userId,
  )
  if (!next) return { status: 'invalid' }
  return (await store.save(accountId, expectedVersion, { teams: next }))
    ? { status: 'ok', version: expectedVersion + 1 }
    : { status: 'conflict' }
}
