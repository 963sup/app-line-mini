import { createHash } from 'node:crypto'
import type { CalendarEdition } from '../../../contexts/operations/contracts/workforce-public.api.ts'

type HolidayFeed = {
  calendarId: string
  events: ReadonlyArray<{ id: string; date: string; name: string; description: string }>
}

export async function taiwanEdition(
  read: (signal?: AbortSignal) => Promise<HolidayFeed>,
  signal?: AbortSignal,
): Promise<CalendarEdition> {
  const feed = await read(signal)
  const events = feed.events
    .map(({ id, name, date, description }) => {
      const label = description.split('\\n')[0]
      if (label !== '國定假日' && label !== '假日節慶')
        throw new Error('Unknown Google holiday category')
      return {
        id,
        name,
        date,
        category: label === '國定假日' ? ('public-holiday' as const) : ('observance' as const),
      }
    })
    .sort((x, y) => x.date.localeCompare(y.date) || x.id.localeCompare(y.id))
  // Ignore volatile export timestamps. Never infer missing years outside the observed envelope.
  const version = createHash('sha256').update(JSON.stringify(events)).digest('hex')
  return {
    source: 'google-calendar',
    calendarId: feed.calendarId,
    version,
    timeZone: 'Asia/Taipei',
    firstDay: events[0].date,
    lastDay: events[events.length - 1].date,
    events,
  }
}
