import type { EnterpriseAffiliation, Team } from '../../../../../relationship/contracts/index.ts'
import type { GovernedAccount } from '../../../../domain/ownership/governed-account.ts'

export type TeamStructure = Pick<EnterpriseAffiliation, 'enterpriseId' | 'linkedTeams'> & {
  teams?: Array<Team>
}
export interface TeamManagement {
  read: (id: string) => Promise<GovernedAccount | undefined>
  mayManage: (subject: string, state: GovernedAccount) => boolean
  removeTeam: (id: string, version: number, teamId: string, teams: Array<Team>) => Promise<boolean>
  save: (
    id: string,
    version: number,
    patch: TeamStructure,
    guard?: { id: string; version: number },
  ) => Promise<boolean>
}
