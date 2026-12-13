/** Calendar dates are UTC days, matching the existing daily scheduler. */
export function sourceDeadlineDue(dueOn: string, now: number) {
  const day = Date.parse(dueOn + 'T00:00:00Z')
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(dueOn) &&
    Number.isFinite(day) &&
    new Date(day).toISOString().slice(0, 10) === dueOn &&
    day <= now
  )
}

export function nextSourceReminderCheck(now: number) {
  return (Math.floor(now / 86_400_000) + 1) * 86_400_000
}
