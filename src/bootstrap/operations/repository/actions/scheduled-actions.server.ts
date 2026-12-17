import { processDueAppointments } from './appointment.server.ts'
import { repositoryEventBus } from '../../../events/repository-event-bus.server.ts'
import {
  retryManualWorkflows,
  triggerDueWorkflows,
} from '../../../dependencies/repository/firestore/manual-workflow.server.ts'
import type { Firestore } from 'firebase-admin/firestore'

/** Recover deliveries and outstanding runs, then report their combined failure count with due triggers.
 * Each operation has its own transaction and can make progress independently within the same sweep.
 */
export async function runScheduledRepositoryActions(db: Firestore) {
  const [events, runs, due, appointments] = await Promise.all([
    repositoryEventBus().retryPending(),
    retryManualWorkflows(db),
    triggerDueWorkflows(db),
    processDueAppointments(db),
  ])
  return events + runs + due + appointments
}
