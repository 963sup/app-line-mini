export type WikiEdit = { slug: string; expectedVersion: number; content: string }
export type SaveWikiRevision = (edit: WikiEdit) => Promise<boolean>
