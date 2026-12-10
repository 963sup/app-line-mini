import type { TeamMembership } from '../../../../domain/membership/team-membership.ts'

export interface TeamMembershipStore {
  read(id: string): Promise<
    | {
        version: number
        members: string[]
        directOwners: string[]
        teams?: TeamMembership[]
      }
    | undefined
  >
  save(id: string, version: number, patch: { teams: TeamMembership[] }): Promise<boolean>
}
