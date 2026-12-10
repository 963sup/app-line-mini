export type ItemArchiveIntent = { projectId: string; itemId: string; archived: boolean }
export type SetItemArchived = (intent: ItemArchiveIntent) => Promise<boolean>
