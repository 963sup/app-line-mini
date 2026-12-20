/** Narrow an untrusted transport field to a record. Its keys and values still need validation. */
export function isInputRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
