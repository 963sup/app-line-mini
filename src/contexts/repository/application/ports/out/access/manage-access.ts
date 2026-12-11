import type { RepositoryRole } from '../../../../contracts/index.ts'
export type { RepositoryRole }
export type BasePermission = 'none' | RepositoryRole

export type ManageRepositoryAccess = {
  inspect(repositoryId?: string): Promise<
    | {
        version: number
        permission: BasePermission
        teams: { id: string; name: string }[]
        repositories: {
          id: string
          name: string
          teamIds: string[]
          accessVersion: number
          teamRoles: { id: string; role?: RepositoryRole }[]
        }[]
      }
    | undefined
  >
  setBase(version: number, value: BasePermission): Promise<boolean>
  teamRead(
    repositoryId: string,
    version: number,
    teamId: string,
    action: 'grant' | 'revoke',
    role?: RepositoryRole,
    accessVersion?: number,
  ): Promise<boolean>
}
