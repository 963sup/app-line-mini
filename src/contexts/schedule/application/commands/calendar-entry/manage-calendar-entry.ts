import {
  changeCalendarEntry,
  type CalendarEntry,
  type CalendarEntryCommand,
} from '../../../domain/calendar-entry/calendar-entry.ts'
import type { CalendarEntryStore } from '../../ports/out/calendar-entry/calendar-entry-store.ts'

/** Current calendar lists exclude cancelled entries and preserve the requested entry kind. */
export function isCurrentCalendarEntry(entry: CalendarEntry, kind: CalendarEntry['kind']) {
  return entry.kind === kind && entry.cancelledAt === undefined
}

type RepositoryAccess = { canManage: boolean; archived: boolean }

/** Read and write eligibility for repository-scoped calendar entries. */
export function calendarEntryAccess({ canManage, archived }: RepositoryAccess) {
  return { canRead: canManage, canWrite: canManage && !archived }
}

/** Creates a directly entered calendar entry with the required reminder date. */
export function createCalendarEntry(
  input: { id: string; kind: CalendarEntry['kind']; title: string; date: string | null },
  access: RepositoryAccess,
  store: CalendarEntryStore,
) {
  if (!calendarEntryAccess(access).canRead) return { status: 'forbidden' } as const
  const { id, kind, title, date } = input
  if (kind === 'reminder') {
    if (date === null) return { status: 'invalid' } as const
    return manageCalendarEntry(
      { action: 'create', entry: { id, kind, title, date } },
      access,
      store,
    )
  }
  return manageCalendarEntry({ action: 'create', entry: { id, kind, title, date } }, access, store)
}

/** Retains calendar-day precision and owns a reminder's terminal state. */
export async function manageCalendarEntry(
  command: CalendarEntryCommand,
  access: RepositoryAccess,
  store: CalendarEntryStore,
  expectedKind?: CalendarEntry['kind'],
) {
  const { canRead, canWrite } = calendarEntryAccess(access)
  if (!canRead || (!expectedKind && command.action !== 'read' && !canWrite))
    return { status: 'forbidden' } as const
  const current = await store.read()
  if (current === null) return { status: 'forbidden' } as const
  // Direct entry checks the addressed kind before the archived-state write guard.
  if (expectedKind && current?.kind !== expectedKind) return { status: 'not-found' } as const
  if (command.action !== 'read' && !canWrite) return { status: 'forbidden' } as const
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
