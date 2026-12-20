import type { TeamStructure } from '../../domain/organization-structure-team-change.policy.ts'
import type { Team } from '../../domain/organization-account-team.entity.ts'
import type { GovernedAccount } from '../../domain/organization-account-governed-account.entity.ts'

export interface TeamManagement {
  read: (id: string) => Promise<GovernedAccount | undefined>
  /** Optional additional restriction on the direct Owner path. */
  mayManage?: (subject: string, state: GovernedAccount) => boolean
  removeTeam: (id: string, version: number, teamId: string, teams: Array<Team>) => Promise<boolean>
  save: (
    id: string,
    version: number,
    patch: TeamStructure,
    guard?: { id: string; version: number },
  ) => Promise<boolean>
}
