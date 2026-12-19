import type { Firestore } from 'firebase-admin/firestore'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreUnitOfWork } from '../../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import {
  appointmentStore,
  dueAppointmentIds,
} from '../../../../infrastructure/persistence/repository/firestore/appointment.server.ts'
import {
  operateAppointment,
  runDueAppointments,
} from '../../../../contexts/collaboration/repository/contracts/application.ts'
import type { AppointmentInput } from '../../../../contexts/collaboration/repository/contracts/operations/actions/appointment.contract.ts'
import { projectTaskAccess } from '../../../../contexts/collaboration/project/contracts/application.ts'
import { taskContract } from '../../../../contexts/collaboration/project/contracts/operations/task/task.contract.ts'
import { performTaskInScope } from '../../project/task/task.server.ts'
import { readRepositorySummary } from '../collaboration.server.ts'
import { isFirebaseUserEnabled } from '../../../../infrastructure/integrations/firebase-admin/auth/identity.server.ts'
import * as v from 'valibot'

function appointmentSources(db: Firestore) {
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

export function processDueAppointments(db: Firestore = adminFirestore(), now = Date.now()) {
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
