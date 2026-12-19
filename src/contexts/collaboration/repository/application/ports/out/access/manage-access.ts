import type { RepositoryRole } from '../../../../contracts/index.ts'

export type { RepositoryRole }
export type BasePermission = 'none' | RepositoryRole

export type ManageRepositoryAccess = {
  inspect: (repositoryId?: string) => Promise<
    | {
        version: number
        permission: BasePermission
        teams: Array<{ id: string; name: string }>
        repositories: Array<{
          id: string
          name: string
          teamIds: Array<string>
          accessVersion: number
          teamRoles: Array<{ id: string; role?: RepositoryRole }>
        }>
      }
    | undefined
  >
  setBase: (version: number, value: BasePermission) => Promise<boolean>
  teamRead: (
    repositoryId: string,
    version: number,
    teamId: string,
    action: 'grant' | 'revoke',
    role?: RepositoryRole,
    accessVersion?: number,
  ) => Promise<boolean>
}
