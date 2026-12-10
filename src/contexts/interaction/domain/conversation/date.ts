/** Tests a local calendar date without applying the host time zone or accepting rollover. */
export function isConversationDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(value + 'T00:00:00Z')
  return Number.isFinite(+parsed) && parsed.toISOString().startsWith(value)
}
