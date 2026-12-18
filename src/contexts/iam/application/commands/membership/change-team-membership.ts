import { canAdvanceVersion } from '../../../../../core/resource/version.ts'
import type { MembershipCommand } from '../../ports/in/membership/change-team-membership.ts'
import { mayManageOwners } from '../../../domain/relationship/ownership.ts'
import { maintainsTeam, updateTeamMembership } from '../../../domain/relationship/membership.ts'
import type { TeamMembershipStore } from '../../ports/out/membership/change-team-membership.ts'

export async function changeTeamMembership(
  subject: string,
  input: MembershipCommand,
  store: TeamMembershipStore,
): Promise<{ status: 'ok'; version: number } | { status: 'forbidden' | 'conflict' | 'invalid' }> {
  const { accountId, expectedVersion, teamId, userId } = input
  const state = await store.read(accountId)
  if (
    state?.id !== accountId ||
    (!mayManageOwners(subject, state) &&
      (input.role !== undefined || !maintainsTeam(subject, state, teamId)))
  )
    return { status: 'forbidden' }
  if (state.version !== expectedVersion || !canAdvanceVersion(expectedVersion))
    return { status: 'conflict' }
  const next = updateTeamMembership(
    state.teams ?? [],
    accountId,
    state.members,
    input.action,
    teamId,
    userId,
    input.role,
  )
  if (!next) return { status: 'invalid' }
  return (await store.save(accountId, expectedVersion, { teams: next }))
    ? { status: 'ok', version: expectedVersion + 1 }
    : { status: 'conflict' }
}
