export type DraftIntent = { projectId: string; title: string; requestId: string }
export type CreateDraft = (intent: DraftIntent) => Promise<string | undefined>
