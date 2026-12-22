import type { AdminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { processDueAppointments } from './repository-appointment.server.ts'
import { repositoryEventBus } from '../../../events/bootstrap-repository-event-bus.server.ts'
import {
  retryManualWorkflows,
  triggerDueWorkflows,
} from '../../../dependencies/repository/firestore/repository-manual-workflow.server.ts'

export function scheduledRepositoryActions(db: AdminFirestore) {
  return {
    retryEvents: () => repositoryEventBus().retryPending(),
    retryWorkflows: () => retryManualWorkflows(db),
    triggerWorkflows: () => triggerDueWorkflows(db),
    processAppointments: () => processDueAppointments(db),
  }
}
