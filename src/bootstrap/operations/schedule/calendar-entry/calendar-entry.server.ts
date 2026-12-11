import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import type { CalendarEntryOperation } from '../../../../contexts/schedule/contracts/operations/calendar-entry/calendar-entry.contract.ts'
import {
  calendarEntryAccess,
  createCalendarEntry,
  isCurrentCalendarEntry,
  manageCalendarEntry,
} from '../../../../contexts/schedule/contracts/application.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import {
  calendarEntryStore,
  listNativeCalendarEntries,
} from '../../../../infrastructure/persistence/schedule/firestore/calendar-entry.server.ts'
import { readRepositorySummary } from '../../repository/collaboration.server.ts'

/** The source owns the dated entry, its current repository generation and its state transition. */
export function performCalendarEntry(
  { subject }: Principal,
  input: CalendarEntryOperation,
  db = adminFirestore(),
) {
  if (!matchesRequiredSubject(subject, input.subject))
    return Promise.resolve({ status: 'forbidden' } as const)
  const { ownerId, repositoryId, kind } = input
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, async (txScope) => {
      const repository = await readRepositorySummary(txScope, repositoryId, subject)
      if (!repository || repository.ownerId !== ownerId) return { status: 'not-found' } as const
      const access = {
        canManage: repository.ownerAccess?.canManage === true,
        archived: repository.archived,
      }
      const eligibility = calendarEntryAccess(access)
      if (!eligibility.canRead) return { status: 'forbidden' } as const
      const scope = { ownerId, repositoryId, ownerGeneration: repository.ownerGeneration }
      if (input.action === 'list') {
        const page = await listNativeCalendarEntries(db, tx, scope, input.cursor)
        return {
          status: 'ok',
          rows: page.records.flatMap((row) =>
            isCurrentCalendarEntry(row, kind)
              ? [
                  {
                    id: row.id,
                    title: row.title,
                    date: row.date,
                    completed: row.kind === 'reminder' && row.completedAt !== undefined,
                  },
                ]
              : [],
          ),
          nextCursor: page.nextCursor,
          canWrite: eligibility.canWrite,
        } as const
      }
      const store = calendarEntryStore(db, tx, { ...scope, id: input.id })
      const result =
        input.action === 'create'
          ? await createCalendarEntry(input, access, store)
          : await manageCalendarEntry(
              input.action === 'reschedule' ? input : { action: input.action, now: Date.now() },
              access,
              store,
              kind,
            )
      if (result.status !== 'ok') return result
      const { record } = result
      if (input.action === 'cancel')
        return { status: 'ok', id: record.id, cancelledAt: record.cancelledAt } as const
      if (input.action === 'complete' && record.kind === 'reminder')
        return { status: 'ok', id: record.id, completedAt: record.completedAt } as const
      return { status: 'ok', id: record.id, title: record.title, date: record.date } as const
    }),
  )
}
