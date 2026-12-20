import { activeParticipationPointer } from './workforce-active-participation.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type { HumanRecords } from '../../../../../contracts/workforce-persistence.api.ts'
import type { HumanRecord } from '../../../../../contracts/workforce-public.api.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'

/** Human intervals and receipts join the activity authorization and session read attempt. */
export function humanRecords(
  attempt: TransactionScope,
  scope: { ownerId: string; repositoryId: string; expectedOwnerGeneration: number },
  session: HumanRecords['session'],
): HumanRecords {
  const { db, transaction: tx } = firestoreTransaction(attempt)
  const root = db
    .collection('humanParticipation')
    .doc(stableTupleKey([scope.ownerId, scope.repositoryId, scope.expectedOwnerGeneration]))
  const records = root.collection('records')
  const receipts = root.collection('receipts')
  const active = (subject: string, kind: string) =>
    root.collection('active').doc(stableTupleKey([subject, kind]))
  const get = async (id: string) =>
    (await tx.get(records.doc(id))).data() as HumanRecord | undefined
  return {
    movement: (subject) => activeParticipationPointer(attempt, subject).movement(),
    clearMovement: (subject) => activeParticipationPointer(attempt, subject).setMovement(undefined),
    key: stableTupleKey,
    session,
    get,
    async receipt(id) {
      return (await tx.get(receipts.doc(id))).data() as
        | { fingerprint: string; target: string }
        | undefined
    },
    async list(subject) {
      const query = subject === undefined ? records : records.where('subject', '==', subject)
      const rows = await tx.get(query.limit(5001))
      if (rows.size > 5000) throw new RangeError('Human record limit exceeded')
      return rows.docs.map((doc) => doc.data() as HumanRecord)
    },
    async open(subject, kind) {
      const pointer = await tx.get(active(subject, kind))
      if (!pointer.exists) return
      const id: unknown = pointer.get('id')
      if (typeof id !== 'string' || !/^[a-f0-9]{64}$/.test(id))
        throw new Error('Invalid human interval pointer')
      const row = await get(id)
      if (
        !row ||
        row.id !== id ||
        row.subject !== subject ||
        row.kind !== kind ||
        row.status !== 'open'
      )
        throw new Error('Invalid open interval')
      return { ...row, kind }
    },
    commit(id, fingerprint, row) {
      const ref = records.doc(row.id)
      if (id === row.id) tx.create(ref, row)
      else tx.set(ref, row)
      if (row.status === 'open') tx.create(active(row.subject, row.kind), { id: row.id })
      if (row.status === 'closed' || (row.kind === 'movement' && row.status === 'cancelled'))
        tx.delete(active(row.subject, row.kind))
      tx.create(receipts.doc(id), { fingerprint, target: row.id, record: row })
    },
  }
}
