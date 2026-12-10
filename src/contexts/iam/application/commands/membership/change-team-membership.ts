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
) {
  const { accountId, expectedVersion, teamId, userId } = input
  const state = await store.read(accountId)
  if (!state || !mayManageOwners(subject, state)) return { status: 'forbidden' }
  if (state.version !== expectedVersion) return { status: 'conflict' }
  const teams = state.teams ?? []
  const team = teams.find((entry) => entry.id === teamId)
  if (!team || !state.members.includes(userId)) return { status: 'invalid' }
  const members = new Set(team.members)
  if (input.action === 'grant') members.add(userId)
  else members.delete(userId)
  const next = teams.map((entry) => (entry === team ? { ...entry, members: [...members] } : entry))
  return (await store.save(accountId, expectedVersion, { teams: next }))
    ? { status: 'ok', version: expectedVersion + 1 }
    : { status: 'conflict' }
}
