import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import type { CalendarEntryOperation } from '../../../../contexts/schedule/contracts/operations/calendar-entry/calendar-entry.contract.ts'
import { operateNativeCalendarEntry } from '../../../../contexts/schedule/contracts/application.ts'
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
  const { repositoryId } = input
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, async (txScope) => {
      return operateNativeCalendarEntry(
        input,
        await readRepositorySummary(txScope, repositoryId, subject),
        {
          now: Date.now,
          list: (scope, cursor) => listNativeCalendarEntries(db, tx, scope, cursor),
          store: (scope) => calendarEntryStore(db, tx, scope),
        },
      )
    }),
  )
}
