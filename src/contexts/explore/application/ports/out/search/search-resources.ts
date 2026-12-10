import type { ResourceLists } from '../resource/lists.ts'

export type SearchScope = { subject: string; term: string; ownerId?: string }

export interface SearchSources extends ResourceLists {
  memberships(subject: string): Promise<{ id: string; name: string }[]>
  profiles(subject: string, term: string): Promise<{ id: string; displayName: string }[]>
}
