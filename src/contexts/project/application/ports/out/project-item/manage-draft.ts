export type DraftChange = { projectId: string; itemId: string; expectedVersion: number } & (
  | { action: 'edit'; title: string; body: string }
  | { action: 'delete' }
)
export type DraftWriter = (command: DraftChange) => Promise<boolean>
