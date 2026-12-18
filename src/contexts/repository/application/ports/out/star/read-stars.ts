export type StarredRepository = {
  id: string
  ownerId: string
  description?: string
  name: string
  starredAt?: number
  languages?: Array<string>
  modifiedAt?: number
  viewerStarred?: boolean
  archived?: boolean
  count?: number
  lists?: Array<string>
}
export type StarReader = {
  list: () => Promise<Array<StarredRepository>>
  summary: (repositoryId: string) => Promise<{ starred: boolean; count: number } | undefined>
}
