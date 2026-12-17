import type { TeamMembership } from '../../../../../relationship/contracts/index.ts'

export interface TeamMembershipStore {
  read: (id: string) => Promise<
    | {
        version: number
        members: Array<string>
        directOwners: Array<string>
        teams?: Array<TeamMembership>
      }
    | undefined
  >
  save: (id: string, version: number, patch: { teams: Array<TeamMembership> }) => Promise<boolean>
}
