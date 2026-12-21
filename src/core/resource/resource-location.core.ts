/**
 * Current coordinates within a repository and a caller-selected collection.
 * The source supplies the current owner and local number. Never persist these
 * as a stable ResourceRef or treat them as proof of read access.
 */
export type RepositoryItemLocation = {
  ownerId: string
  repositoryId: string
  number: number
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

/** Encoded root for non-router transports and matching an already encoded pathname. */
export function repositoryPath({
  ownerId,
  repositoryId,
}: Pick<RepositoryItemLocation, 'ownerId' | 'repositoryId'>) {
  return '/repositories/' + encodeURIComponent(ownerId) + '/' + encodeURIComponent(repositoryId)
}

/** Parse a decoded ASCII resource slug and normalize case. Source-specific name limits still apply. */
export function parseSlug(value: unknown): string | undefined {
  if (
    typeof value !== 'string' ||
    value.length > 100 ||
    !/^[A-Za-z0-9]+(?:[-_][A-Za-z0-9]+)*$/.test(value)
  )
    return undefined
  return value.toLowerCase()
}
