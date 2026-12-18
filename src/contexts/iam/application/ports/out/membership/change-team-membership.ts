import type { TeamMembership } from '../../../../domain/relationship/membership.ts'

export interface TeamMembershipStore {
  read: (id: string) => Promise<
    | {
        id: string
        version: number
        members: Array<string>
        directOwners: Array<string>
        publicMembers?: Array<string>
        teams?: Array<TeamMembership>
      }
    | undefined
  >
  save: (id: string, version: number, patch: { teams: Array<TeamMembership> }) => Promise<boolean>
}
