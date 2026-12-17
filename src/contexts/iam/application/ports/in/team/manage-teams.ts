import type { TeamChange } from '../../../../domain/relationship/team.ts'
import type { AffiliationChange } from '../../../../domain/relationship/affiliation.ts'

/** Team and affiliation changes share the owning account version. */
export type TeamCommand = { accountId: string; expectedVersion: number } & (
  | TeamChange
  | AffiliationChange
)
