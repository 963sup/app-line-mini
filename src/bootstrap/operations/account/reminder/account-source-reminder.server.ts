import type { Firestore } from 'firebase-admin/firestore'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { matchesRequiredSubject } from '../../../../core/authorization/authorization-expected-subject.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreUnitOfWork } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import {
  dueSourceReminderIds,
  sourceReminderStore,
} from '../../../../contexts/communication/adapters/outbound/persistence/notification/firestore/notification-source-reminder.server.ts'
import {
  deliverDueSourceReminders,
  manageSourceReminder,
  reminderResolver,
} from '../../../../contexts/communication/contracts/notification-application.api.ts'
import type { SourceReminderInput } from '../../../../contexts/communication/contracts/notification-reminder-source-reminder.contract.ts'
import { readPublishedMilestoneDeadline } from '../../../dependencies/repository/firestore/repository-classifications.server.ts'
import { readProjectDateDeadline } from '../../project/project-collaboration.server.ts'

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
