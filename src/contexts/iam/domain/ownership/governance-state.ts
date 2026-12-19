import type { OwnershipFacts } from '../relationship/ownership.ts'
import type { Team } from '../team/team.ts'

/** Shared governance facts, versioned separately for each owning account. */
export type GovernanceState = OwnershipFacts & {
  version: number
  visible?: boolean
  name?: string
  teams?: Array<Team>
}

/** Both governance roots start with the initiating User as their only effective Owner. */
export function initialGovernance(subject: string, name?: string): GovernanceState {
  return {
    version: 1,
    members: [subject],
    directOwners: [subject],
    ...(name !== undefined && { name }),
  }
}
