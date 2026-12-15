export function projectTitle(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 512) return undefined
  return value.trim() || undefined
}
