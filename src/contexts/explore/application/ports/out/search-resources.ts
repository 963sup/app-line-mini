import type { SearchHit } from '../../../contracts/index.ts'
export type SearchScope = { subject: string; term: string; ownerId?: string }
export type SearchSource = (query: SearchScope) => Promise<SearchHit[]>
