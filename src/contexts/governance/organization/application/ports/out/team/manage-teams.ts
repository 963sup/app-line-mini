import type { EnterpriseAffiliation } from '../../../../domain/structure/affiliation.ts'
import type { Team } from '../../../../domain/account/team.ts'
import type { GovernedAccount } from '../../../../domain/account/governed-account.ts'

export type TeamStructure = Pick<EnterpriseAffiliation, 'enterpriseId' | 'linkedTeams'> & {
  membersCanCreateTeams?: boolean
  publicMembers?: Array<string>
  teams?: Array<Team>
}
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
