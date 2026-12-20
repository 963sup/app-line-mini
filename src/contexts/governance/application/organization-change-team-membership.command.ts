import { rosterAuthority } from '../domain/organization-membership-access-directory.policy.ts'
import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'
import type { MembershipCommand } from '../ports/inbound/organization-change-team-membership.in-port.ts'
import { updateTeamMembership } from '../domain/organization-membership.aggregate.ts'
import type { TeamMembershipStore } from '../ports/outbound/organization-change-team-membership.out-port.ts'

export async function changeTeamMembership(
  subject: string,
  input: MembershipCommand,
  store: TeamMembershipStore,
): Promise<{ status: 'ok'; version: number } | { status: 'forbidden' | 'conflict' | 'invalid' }> {
  const { accountId, expectedVersion, teamId, userId } = input
  const state = await store.read(accountId)
  if (state?.id !== accountId) return { status: 'forbidden' }
  const authority = rosterAuthority(subject, state, teamId)
  if (!authority || (input.role !== undefined && authority !== 'owner'))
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
