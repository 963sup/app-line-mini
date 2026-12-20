import type { EnterpriseAffiliation } from '../domain/organization-structure-affiliation.model.ts'
import type { Team } from '../domain/organization-account-team.model.ts'
import type { GovernedAccount } from '../domain/organization-account-governed-account.model.ts'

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
