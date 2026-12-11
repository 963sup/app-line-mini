export type MilestoneDetails = Readonly<{
  title: string
  description?: string
  dueOn?: string
  state: 'open' | 'closed'
}>
export function milestoneTitleAndDate(title: string, dueOn?: string) {
  const clean = title.trim()
  if (!clean) throw new Error('Milestone title is required')
  if (dueOn !== undefined) {
    const date = new Date(dueOn + 'T00:00:00Z')
    if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== dueOn)
      throw new Error('Milestone due date must be a valid YYYY-MM-DD date')
  }
  return { title: clean, dueOn }
}
