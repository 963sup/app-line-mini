import type { InferOutput } from 'valibot'
import type { searchHit } from './resource-hit.ts'

export type SearchHit = InferOutput<typeof searchHit>

export { isSearchSort, sortSearchHits, type SearchSort } from '../domain/discovery/sort.ts'
export const searchKinds = ['account', 'organization', 'repository', 'project'] as const
export const searchTermLimit = 128
export function isSearchKind(value: unknown): value is SearchHit['kind'] {
  return searchKinds.some((kind) => kind === value)
}

export type { GlobalResource, ResourcePageInput } from './all-resources.ts'
