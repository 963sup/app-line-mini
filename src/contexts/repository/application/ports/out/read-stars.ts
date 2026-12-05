export type StarredRepository = { id: string; ownerId: string; name: string }
export type StarReader = {
  list: () => Promise<StarredRepository[]>
  summary: (repositoryId: string) => Promise<{ starred: boolean; count: number } | undefined>
}
