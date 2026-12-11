import type { Principal } from '../../../core/identity/principal.ts'
import {
  manageAppointment,
  type AppointmentCommand,
} from '../../../contexts/schedule/contracts/application.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import { appointmentStore } from '../../../infrastructure/persistence/schedule/firestore/appointment.server.ts'
import { readRepositorySummary } from '../repository/collaboration.server.ts'

export function performAppointment(
  { subject }: Principal,
  command: AppointmentCommand,
  db = adminFirestore(),
) {
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, async (scope) => {
      const repository = await readRepositorySummary(scope, command.repositoryId, subject)
      if (!repository || repository.ownerId !== command.ownerId)
        return { status: 'not-found' } as const
      return manageAppointment(
        command,
        { canManage: repository.ownerAccess?.canManage === true, archived: repository.archived },
        appointmentStore(db, tx, command, repository.ownerGeneration),
      )
    }),
  )
}
