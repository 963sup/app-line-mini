import { changeCalendarEntry } from '../../../../domain/intangible/confirmed-item/calendar-entry.ts'
import type { CalendarCommand } from '../../../../domain/intangible/confirmed-item/calendar-entry.ts'
import type { CalendarEntryStore } from '../../../ports/out/intangible/calendar-entry-store.ts'

/** Only confirmed conversation sources can update dates or close reminders in the review transaction. */
export async function manageCalendarEntry(
  command: CalendarCommand,
  access: { canManage: boolean; archived: boolean },
  store: CalendarEntryStore,
) {
  if (!access.canManage || (command.action !== 'read' && access.archived))
    return { status: 'forbidden' } as const
  const current = await store.read()
  if (current === null) return { status: 'forbidden' } as const
  if (command.action === 'read')
    return current
      ? ({ status: 'ok', record: current } as const)
      : ({ status: 'not-found' } as const)
  const record = changeCalendarEntry(current, command)
  if (!record?.title.trim()) return { status: 'invalid' } as const
  if (record !== current) store.save(record)
  return { status: 'ok', record } as const
}
