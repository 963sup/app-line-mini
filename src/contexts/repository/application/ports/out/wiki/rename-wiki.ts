export type PathChange = { slug: string; newSlug: string; expectedPathVersion: number }
export type RenameWiki = (change: PathChange) => Promise<boolean>
