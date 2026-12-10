const dayMs = 86_400_000
export function contributionPeriod(year: number | undefined, now = Date.now()) {
  const today = new Date(now)
  const until = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + 1)
  if (year === undefined) {
    const end = new Date(until)
    const startDay = Math.min(
      end.getUTCDate(),
      new Date(Date.UTC(end.getUTCFullYear() - 1, end.getUTCMonth() + 1, 0)).getUTCDate(),
    )
    return { from: Date.UTC(end.getUTCFullYear() - 1, end.getUTCMonth(), startDay), until }
  }
  if (!Number.isInteger(year) || year < 1970 || year > today.getUTCFullYear())
    throw new Error('無效的年度')
  return { from: Date.UTC(year, 0, 1), until: Math.min(until, Date.UTC(year + 1, 0, 1)) }
}
export function contributionDays(from: number, until: number) {
  return Array.from({ length: (until - from) / dayMs }, (_, i) =>
    new Date(from + i * dayMs).toISOString().slice(0, 10),
  )
}
