import { calendarDayTimestamp, utcDayMs } from '../../../core/time/time-calendar-day.core.ts'

/** Only Google's zh-TW one-day holiday feed. Reject unsupported semantics atomically. */
export function decodeTaiwanCalendar(text: string) {
  const lines = text
    .replace(/\r?\n[ \t]/g, '')
    .trimEnd()
    .split(/\r?\n/)
  if (
    lines.shift() !== 'BEGIN:VCALENDAR' ||
    lines.pop() !== 'END:VCALENDAR' ||
    !lines.includes('X-WR-CALNAME:台灣的節慶假日')
  )
    return
  const events = []
  let fields: Map<string, string> | undefined
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      if (fields) return
      fields = new Map()
    } else if (line === 'END:VEVENT') {
      if (!fields) return
      const id = fields.get('UID'),
        name = fields.get('SUMMARY'),
        description = fields.get('DESCRIPTION')
      const date = day(fields.get('DTSTART;VALUE=DATE'))
      const end = day(fields.get('DTEND;VALUE=DATE'))
      const start = calendarDayTimestamp(date)
      if (
        !id?.trim() ||
        !name?.trim() ||
        !description ||
        fields.get('STATUS') !== 'CONFIRMED' ||
        start === undefined ||
        calendarDayTimestamp(end) !== start + utcDayMs
      )
        return
      events.push({ id, name, date, description })
      fields = undefined
    } else {
      const colon = line.indexOf(':')
      if (colon < 1) return
      const key = line.slice(0, colon)
      if (/^(BEGIN|END|RRULE|RDATE|EXDATE|RECURRENCE-ID|EXRULE)(;|$)/.test(key) || fields?.has(key))
        return
      if (!fields && !/^(PRODID|VERSION|CALSCALE|METHOD|X-WR-[A-Z]+)$/.test(key)) return
      fields?.set(key, line.slice(colon + 1))
    }
  }
  if (fields || !events.length) return
  return events
}

function day(value = '') {
  return /^(\d{4})(\d{2})(\d{2})$/.test(value)
    ? value.slice(0, 4) + '-' + value.slice(4, 6) + '-' + value.slice(6)
    : ''
}
