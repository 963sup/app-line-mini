export interface TeamMembershipStore {
  read(id: string): Promise<
    | {
        version: number
        members: string[]
        directOwners: string[]
        teams?: {
          id: string
          members: string[]
          name: string
          ownerAccountId: string
        }[]
      }
    | undefined
  >
  save(
    id: string,
    version: number,
    patch: { teams: { id: string; name: string; ownerAccountId: string; members: string[] }[] },
  ): Promise<boolean>
}
