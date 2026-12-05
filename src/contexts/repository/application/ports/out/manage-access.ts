export type BasePermission = 'none' | 'read'

export type Port = {
  inspect(repositoryId?: string): Promise<
    | {
        version: number
        permission: BasePermission
        teams: { id: string; name: string }[]
        repositories: { id: string; name: string; teamIds: string[] }[]
      }
    | undefined
  >
  setBase(version: number, value: BasePermission): Promise<boolean>
  teamRead(
    repositoryId: string,
    version: number,
    teamId: string,
    action: 'grant' | 'revoke',
  ): Promise<boolean>
}
