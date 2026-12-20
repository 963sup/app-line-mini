import { upstream } from '../../http/request/http-upstream.server.ts'
import { decodeTaiwanCalendar } from './google-calendar-taiwan.protocol.ts'

const calendarId = 'zh-tw.taiwan#holiday@group.v.calendar.google.com'
const url =
  'https://calendar.google.com/calendar/ical/' +
  encodeURIComponent(calendarId) +
  '/public/basic.ics'

export async function fetchTaiwanHolidays(signal?: AbortSignal) {
  const response = await upstream(url, { signal })
  const events = decodeTaiwanCalendar(await response.text())
  if (!events || response.status !== 200) throw new Error('Incomplete Google holiday calendar')
  return { calendarId, events }
}
