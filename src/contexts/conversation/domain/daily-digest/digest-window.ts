export const digestDay = 86_400_000
/** Return the first 03:00 UTC boundary strictly after subscription, even when it starts exactly at 03:00. */
export function nextDigestSlot(now: number) {
  const boundary = Math.floor((now - 3 * 3_600_000) / digestDay) * digestDay + 3 * 3_600_000
  return boundary + digestDay
}
