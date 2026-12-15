import type { Team } from '../../../../domain/team/team.ts'
import type { EnterpriseAffiliation } from '../../../../domain/organization/organization.ts'
import type { GovernedAccount } from '../../../../domain/ownership/governed-account.ts'

export type TeamRecord = Team
export type TeamStructure = Pick<EnterpriseAffiliation, 'enterpriseId' | 'linkedTeams'> & {
  teams?: Array<TeamRecord>
}
export type TeamState = GovernedAccount
export interface TeamManagement {
  read: (id: string) => Promise<TeamState | undefined>
  mayManage: (subject: string, state: TeamState) => boolean
  removeTeam: (
    id: string,
    version: number,
    teamId: string,
    teams: Array<TeamRecord>,
  ) => Promise<boolean>
  save: (
    id: string,
    version: number,
    patch: TeamStructure,
    guard?: { id: string; version: number },
  ) => Promise<boolean>
}
