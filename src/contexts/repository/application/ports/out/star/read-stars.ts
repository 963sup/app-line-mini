export type StarredRepository = {
  id: string
  ownerId: string
  description?: string
  name: string
  starredAt?: number
  languages?: string[]
  modifiedAt?: number
  viewerStarred?: boolean
  archived?: boolean
  count?: number
  lists?: string[]
}
export type StarReader = {
  list: () => Promise<StarredRepository[]>
  summary: (repositoryId: string) => Promise<{ starred: boolean; count: number } | undefined>
}
