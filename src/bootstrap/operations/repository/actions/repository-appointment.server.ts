import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import type { AdminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreUnitOfWork } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import {
  appointmentStore,
  dueAppointmentIds,
} from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-appointment.server.ts'
import {
  operateAppointment,
  runDueAppointments,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import type { AppointmentInput } from '../../../../contexts/collaboration/contracts/repository-actions-appointment.contract.ts'
import { projectTaskAccess } from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import { taskContract } from '../../../../contexts/collaboration/contracts/project-task-task.contract.ts'
import { performTaskInScope } from '../../project/task/project-task.server.ts'
import { readRepositorySummary } from '../repository-collaboration.server.ts'
import { isFirebaseUserEnabled } from '../../../../infrastructure/integrations/firebase-admin/auth/firebase-admin-identity.server.ts'
import * as v from 'valibot'

function appointmentSources(db: AdminFirestore) {
  return {
    work: firestoreUnitOfWork(db),
    store: appointmentStore,
    repository: readRepositorySummary,
    taskAccess: projectTaskAccess,
  }
}

export function appointmentForActor(
  { subject }: Principal,
  input: AppointmentInput,
  db = adminFirestore(),
  now = Date.now(),
) {
  return operateAppointment(subject, input, now, appointmentSources(db))
}

export function processDueAppointments(db = adminFirestore(), now = Date.now()) {
  return runDueAppointments(now, {
    ...appointmentSources(db),
    due: (at) => dueAppointmentIds(db, at),
    enabled: isFirebaseUserEnabled,
    createTask: async (scope, task) =>
      (
        await performTaskInScope(
          scope,
          task.subject,
          v.parse(taskContract.actions.create.input, task),
        )
      ).status,
    failure: (id, error) => console.error('Scheduled operation remains due', id, error),
  })
}
