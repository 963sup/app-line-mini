import type { TeamSummary } from '../../../../contracts/index.ts'

export type TeamRecord = TeamSummary & { members: string[]; incarnation?: string }
export type TeamStructure = {
  teams?: TeamRecord[]
  enterpriseId?: string | null
  linkedTeams?: string[]
}
export type TeamState = TeamStructure & {
  version: number
  members: string[]
  directOwners: string[]
}
export interface TeamManagement {
  read(id: string): Promise<TeamState | undefined>
  mayManage(subject: string, state: TeamState): boolean
  removeTeam(id: string, version: number, teamId: string, teams: TeamRecord[]): Promise<boolean>
  save(
    id: string,
    version: number,
    patch: TeamStructure,
    guard?: { id: string; version: number },
  ): Promise<boolean>
}
