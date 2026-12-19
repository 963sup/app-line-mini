import type { Firestore } from 'firebase-admin/firestore'
import type { Principal } from '../../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreUnitOfWork } from '../../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import {
  dueSourceReminderIds,
  sourceReminderStore,
} from '../../../../infrastructure/persistence/notification/firestore/source-reminder.server.ts'
import {
  deliverDueSourceReminders,
  manageSourceReminder,
  reminderResolver,
} from '../../../../contexts/communication/notification/contracts/application.ts'
import type { SourceReminderInput } from '../../../../contexts/communication/notification/contracts/operations/reminder/source-reminder.contract.ts'
import { readPublishedMilestoneDeadline } from '../../../dependencies/repository/firestore/classifications.server.ts'
import { readProjectDateDeadline } from '../../project/collaboration.server.ts'

const sources = { milestone: readPublishedMilestoneDeadline, projectDate: readProjectDateDeadline }

export function sourceReminderForActor(
  actor: Principal,
  input: SourceReminderInput,
  work = firestoreUnitOfWork(),
  now = Date.now(),
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' as const }
  return work.run((scope) =>
    manageSourceReminder(input, sourceReminderStore(scope), reminderResolver(scope, sources), now),
  )
}

/** An in-app receipt is actual delivery. This is not an external push or a queue acknowledgment. */
export async function processDueSourceReminders(
  db: Firestore = adminFirestore(),
  now = Date.now(),
) {
  return deliverDueSourceReminders(now, {
    work: firestoreUnitOfWork(db),
    due: (time) => dueSourceReminderIds(db, time),
    store: sourceReminderStore,
    sources,
    report: (error) => console.error('Source reminder delivery failed', error),
  })
}
