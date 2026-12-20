import { isParticipationTime } from './workforce-working-time-time-interval.model.ts'

export type CalendarHead = Readonly<{ version: string; refreshedAt: number; revision: number }>

const refreshAfterMs = 6 * 60 * 60 * 1000

/** An explicit version never consults the clock or falls through to a live refresh. */
export function calendarLookup(
  version: string | undefined,
  head: CalendarHead | undefined,
  now: number,
) {
  if (version !== undefined)
    return /^[a-f0-9]{64}$/.test(version)
      ? ({ kind: 'snapshot', version } as const)
      : ({ kind: 'invalid' } as const)
  if (!isParticipationTime(now)) return { kind: 'invalid' } as const
  if (head) {
    const age = now - head.refreshedAt
    if (age < 0) return { kind: 'invalid' } as const
    if (age < refreshAfterMs) return { kind: 'snapshot', version: head.version } as const
  }
  return { kind: 'refresh', revision: head?.revision ?? 0 } as const
}
