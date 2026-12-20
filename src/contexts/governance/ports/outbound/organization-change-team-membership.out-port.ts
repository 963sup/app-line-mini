import type {
  MembershipRoster,
  TeamMembership,
} from '../../domain/organization-membership.aggregate.ts'

export interface TeamMembershipStore {
  read: (id: string) => Promise<MembershipRoster | undefined>
  save: (id: string, version: number, patch: { teams: Array<TeamMembership> }) => Promise<boolean>
}
