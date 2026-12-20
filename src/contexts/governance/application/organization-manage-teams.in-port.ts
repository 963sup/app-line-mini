import type { TeamChange } from '../domain/organization-account-team.model.ts'
import type { AffiliationChange } from '../domain/organization-structure-affiliation.model.ts'

/** Team and affiliation changes share the owning account version. */
export type TeamCommand = { accountId: string; expectedVersion: number } & (
  | { action: 'creation-policy'; membersCanCreateTeams: boolean }
  | {
      action: 'set-parent'
      teamId: string
      parentTeamId: string
      review: 'request' | 'approve' | 'reject' | 'cancel'
    }
  | { action: 'rename'; teamId: string; name: string; description?: string; notifications: boolean }
  | TeamChange
  | AffiliationChange
)
