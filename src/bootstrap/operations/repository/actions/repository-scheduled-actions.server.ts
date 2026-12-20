import { processDueAppointments } from './repository-appointment.server.ts'
import { repositoryEventBus } from '../../../events/bootstrap-repository-event-bus.server.ts'
import {
  retryManualWorkflows,
  triggerDueWorkflows,
} from '../../../dependencies/repository/firestore/repository-manual-workflow.server.ts'
import type { Firestore } from 'firebase-admin/firestore'

export function scheduledRepositoryActions(db: Firestore) {
  return {
    retryEvents: () => repositoryEventBus().retryPending(),
    retryWorkflows: () => retryManualWorkflows(db),
    triggerWorkflows: () => triggerDueWorkflows(db),
    processAppointments: () => processDueAppointments(db),
  }
}
