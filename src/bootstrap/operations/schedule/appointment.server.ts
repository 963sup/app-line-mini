import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import {
  manageAppointment,
  readAgenda,
  type AppointmentCommand,
  type AppointmentReference,
} from '../../../contexts/schedule/contracts/application.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import {
  appointmentStore,
  listUserAppointments,
  userAppointmentStore,
} from '../../../infrastructure/persistence/schedule/firestore/appointment.server.ts'
import { readResourceOwnerAccess } from '../iam/resource-owner-access.server.ts'
import { readRepositorySummary } from '../repository/collaboration.server.ts'

async function appointmentInScope(
  db: Firestore,
  tx: Transaction,
  scope: TransactionScope,
  subject: string,
  command: AppointmentCommand,
) {
  if (command.repositoryId === undefined) {
    if (command.ownerId !== subject) return { status: 'not-found' } as const
    const access = await readResourceOwnerAccess(subject, command.ownerId, scope)
    if (!access?.canManage) return { status: 'forbidden' } as const
    return manageAppointment(
      command,
      { canManage: access.canManage, archived: false },
      userAppointmentStore(db, tx, subject, command.id),
    )
  }
  const repository = await readRepositorySummary(scope, command.repositoryId, subject)
  if (!repository || repository.ownerId !== command.ownerId) return { status: 'not-found' } as const
  return manageAppointment(
    command,
    { canManage: repository.ownerAccess?.canManage === true, archived: repository.archived },
    appointmentStore(
      db,
      tx,
      { ...command, repositoryId: command.repositoryId },
      repository.ownerGeneration,
    ),
  )
}

/** Lists only the authenticated User's appointments, including cancelled records. */
export async function performUserAppointmentList({ subject }: Principal, db = adminFirestore()) {
  const access = await readResourceOwnerAccess(subject, subject)
  if (!access?.canManage) return { status: 'forbidden' } as const
  return { status: 'ok', appointments: await listUserAppointments(db, subject) } as const
}

export function performAppointment(
  { subject }: Principal,
  command: AppointmentCommand,
  db = adminFirestore(),
) {
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, (scope) =>
      appointmentInScope(db, tx, scope, subject, command),
    ),
  )
}

/** Authorize every source and read its current record in one Firestore snapshot. */
export function performAppointmentAgenda(
  { subject }: Principal,
  references: readonly AppointmentReference[],
  db = adminFirestore(),
) {
  return db.runTransaction(
    (tx) =>
      withFirestoreTransactionScope(db, tx, async (scope) => ({
        status: 'ok' as const,
        entries: await readAgenda(references, async (reference) => {
          const result = await appointmentInScope(db, tx, scope, subject, {
            ...reference,
            action: 'read',
          })
          if (result.status === 'ok') return result.record
        }),
      })),
    { readOnly: true },
  )
}
