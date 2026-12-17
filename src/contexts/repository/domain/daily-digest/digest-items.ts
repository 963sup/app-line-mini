type DigestCandidate = {
  item: { kind: string; date?: string | null }
  completedAt?: number
}

/** Select outstanding items for the supplied slot in the group policy time zone.
 * The caller supplies authorized rows with calendar dates and owns delivery.
 */
export function dueDigestItems<T extends DigestCandidate>(
  rows: ReadonlyArray<T>,
  slot: number,
  timeZone: string,
) {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone }).format(slot)
  return rows.filter(({ item, completedAt }) => {
    if (completedAt !== undefined) return false
    const date = typeof item.date === 'string' ? item.date : null
    if (item.kind === 'event') return date === day
    return (item.kind === 'task' || item.kind === 'reminder') && (!date || date <= day)
  })
}
