import type { AffiliationChange } from '../../../../domain/relationship/affiliation.ts'

/** Team and affiliation changes share the owning account version. */
export type TeamCommand = { accountId: string; expectedVersion: number } & (
  | { action: 'create'; teamId: string; name: string; parentTeamId?: string }
  | { action: 'set-parent'; teamId: string; parentTeamId: string | null }
  | { action: 'rename'; teamId: string; name: string }
  | { action: 'delete'; teamId: string }
  | { action: 'visibility'; teamId: string; visible: boolean }
  | AffiliationChange
)
