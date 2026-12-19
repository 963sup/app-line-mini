import { isCalendarDay } from '../../../../../core/time/calendar-day.ts'

export type MilestoneDetails = Readonly<{
  title: string
  description?: string
  dueOn?: string
  state: 'open' | 'closed'
}>
export function milestoneTitleAndDate(title: string, dueOn?: string) {
  const clean = title.trim()
  if (!clean) throw new Error('Milestone title is required')
  if (dueOn !== undefined && !isCalendarDay(dueOn))
    throw new Error('Milestone due date must be a valid YYYY-MM-DD date')
  return { title: clean, dueOn }
}
