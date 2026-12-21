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
