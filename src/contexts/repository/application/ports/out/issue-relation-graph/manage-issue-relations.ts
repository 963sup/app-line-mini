export type RelationIntent = {
  kind: 'sub-issue' | 'blocks'
  action: 'link' | 'unlink' | 'reparent'
  newParent?: { repositoryId: string; ownerId?: string; number: number }
  sourceId: string
  targetRepositoryId: string
  targetOwnerId?: string
  targetNumber: number
}
export type WriteRelation = (intent: RelationIntent) => Promise<boolean>
