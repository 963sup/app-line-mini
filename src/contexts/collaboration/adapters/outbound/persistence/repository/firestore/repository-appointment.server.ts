import type { DocumentSnapshot, Firestore } from 'firebase-admin/firestore'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { documentIdPage } from '../../../../../../../infrastructure/persistence/firestore/firestore-document-id-page.server.ts'
import type {
  Appointment,
  AppointmentStore,
} from '../../../../../contracts/repository-persistence.api.ts'

const appointments = (db: Firestore) => db.collection('scheduleAppointments')
const scopeKey = (
  record: Pick<Appointment, 'subject' | 'ownerId' | 'repositoryId' | 'ownerGeneration'>,
) => stableTupleKey([record.subject, record.ownerId, record.repositoryId, record.ownerGeneration])

function readAppointment(doc: DocumentSnapshot): Appointment | undefined {
  if (!doc.exists || doc.get('operation') !== 'project.task.create') return
  const { actionScope, actionDueAt, ...record } = doc.data() as Appointment & {
    actionScope: string
    actionDueAt: number | null
  }
  if (
    record.id !== doc.id ||
    actionScope !== scopeKey(record) ||
    actionDueAt !== (record.status === 'pending' ? record.scheduledAt : null)
  )
    throw Error('Invalid appointment projection')
  return record
}

/** Only the admitted operation projection uses actionScope/actionDueAt; retained historical appointments
 * are neither adopted nor rewritten. A terminal result leaves the due index without deleting history. */
export function appointmentStore(scope: TransactionScope): AppointmentStore {
  const { db, transaction } = firestoreTransaction(scope)
  const records = appointments(db)
  function stored(record: Appointment) {
    return {
      ...record,
      actionScope: scopeKey(record),
      actionDueAt: record.status === 'pending' ? record.scheduledAt : null,
    }
  }
  return {
    key: stableTupleKey,
    async read(id) {
      return readAppointment(await transaction.get(records.doc(id)))
    },
    async list(target, cursor) {
      const page = await documentIdPage(
        transaction,
        records.where('actionScope', '==', scopeKey(target)),
        cursor,
      )
      return {
        rows: page.documents.flatMap((doc) => {
          const row = readAppointment(doc)
          return row &&
            row.subject === target.subject &&
            row.ownerId === target.ownerId &&
            row.repositoryId === target.repositoryId &&
            row.ownerGeneration === target.ownerGeneration
            ? [row]
            : []
        }),
        nextCursor: page.nextCursor,
      }
    },
    create(record) {
      transaction.create(records.doc(record.id), stored(record))
    },
    save(record) {
      transaction.set(records.doc(record.id), stored(record))
    },
  }
}

export async function dueAppointmentIds(db: Firestore, now: number) {
  const rows = await appointments(db)
    .where('actionDueAt', '>=', 0)
    .where('actionDueAt', '<=', now)
    .orderBy('actionDueAt')
    .limit(20)
    .get()
  return rows.docs.map((doc) => doc.id)
}
