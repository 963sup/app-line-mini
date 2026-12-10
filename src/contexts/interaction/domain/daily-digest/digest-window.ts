import type { Conversation } from '../conversation/conversation.ts'
import { confirmedTools } from '../confirmed-item/confirmed-tools.ts'

export const digestDay = 86_400_000
/** Return the first 03:00 UTC boundary strictly after subscription, even when it starts exactly at 03:00. */
export function nextDigestSlot(now: number) {
  const boundary = Math.floor((now - 3 * 3_600_000) / digestDay) * digestDay + 3 * 3_600_000
  return boundary + digestDay
}

/** Events are due on their local date. Unfinished reminders and tasks also include overdue or undated items. */
export function outstandingTools(record: Conversation, slot: number) {
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone: record.policy.candidateTimeZone ?? 'UTC',
  }).format(slot)
  return confirmedTools(record).filter(({ item, completedAt }) => {
    if (completedAt !== undefined) return false
    const date = 'date' in item ? item.date : null
    if (item.kind === 'event') return date === day
    if (item.kind === 'reminder' || item.kind === 'task') return !date || date <= day
    return false
  })
}
