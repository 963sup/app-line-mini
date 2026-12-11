import {
  changeCalendarEntry,
  type CalendarEntryCommand,
} from '../../../domain/calendar-entry/calendar-entry.ts'
import type { CalendarEntryStore } from '../../ports/out/calendar-entry/calendar-entry-store.ts'

/** Retains calendar-day precision and owns a reminder's terminal state. */
export async function manageCalendarEntry(
  command: CalendarEntryCommand,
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
  if (
    !current &&
    command.action !== 'adopt' &&
    command.action !== 'create' &&
    !('confirmed' in command)
  )
    return { status: 'not-found' } as const
  const record = changeCalendarEntry(current, command)
  if (!record?.title.trim()) return { status: 'invalid' } as const
  if (record !== current) store.save(record)
  return { status: 'ok', record } as const
}
