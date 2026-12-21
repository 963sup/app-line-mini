/**
 * Current coordinates within a repository and a caller-selected collection.
 * The source supplies the current owner and local number. Never persist these
 * as a stable ResourceRef or treat them as proof of read access.
 */
export type RepositoryItemLocation = {
  readonly ownerId: string
  readonly repositoryId: string
  readonly number: number
}

/**
 * Parse a decoded, canonical positive decimal path segment without rounding.
 * Invalid input returns undefined. Source-specific limits still apply.
 */
export function parseResourceNumber(segment: string): number | undefined {
  if (!/^[1-9]\d*$/.test(segment)) return undefined
  const number = Number(segment)
  return Number.isSafeInteger(number) ? number : undefined
}
