type ScheduledItem = {
  item: { kind: string }
  completedAt?: number
}

/** A digest triggers for the current local day and carries incomplete work forward. */
export function dueDigestItems<T extends ScheduledItem>(rows: T[], slot: number, timeZone: string) {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone }).format(slot)
  return rows.filter(({ item, completedAt }) => {
    if (completedAt !== undefined) return false
    const date = 'date' in item && typeof item.date === 'string' ? item.date : null
    if (item.kind === 'event') return date === day
    return (item.kind === 'task' || item.kind === 'reminder') && (!date || date <= day)
  })
}
