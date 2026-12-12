import { createHash } from 'node:crypto'
import { FieldPath } from 'firebase-admin/firestore'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import type {
  BudgetScope,
  Disbursement,
  DisbursementStore,
} from '../../../../contexts/finance/contracts/persistence.ts'
import { firestoreTransaction } from '../../../integrations/firebase/admin/firestore/transaction-scope.server.ts'

const key = (parts: (string | number | null)[]) =>
  createHash('sha256').update(JSON.stringify(parts)).digest('hex')
const scopeKey = (target: BudgetScope & { affiliationVersion: number; ownerGeneration: number }) =>
  key([
    target.enterpriseId,
    target.organizationId ?? null,
    target.repositoryId ?? null,
    target.affiliationVersion,
    target.ownerGeneration,
  ])

/** Finance retains only intent, decision and source receipt references. */
export function firestoreDisbursements(scope: TransactionScope): DisbursementStore {
  const { db, transaction } = firestoreTransaction(scope)
  const collection = db.collection('financeDisbursements')
  const ref = (enterpriseId: string, id: string) => collection.doc(key([enterpriseId, id]))
  return {
    async read(enterpriseId, id) {
      return (await transaction.get(ref(enterpriseId, id))).data() as Disbursement | undefined
    },
    async list(target, beneficiaryId, after) {
      let query = collection.where('scopeKey', '==', scopeKey(target))
      if (beneficiaryId) query = query.where('beneficiaryId', '==', beneficiaryId)
      query = query.orderBy(FieldPath.documentId())
      if (after) query = query.startAfter(after)
      const { docs } = await transaction.get(query.limit(31))
      return {
        records: docs.slice(0, 30).map((doc) => doc.data() as Disbursement),
        nextCursor: docs.length > 30 ? docs[29]!.id : null,
      }
    },
    async listOwn(beneficiaryId, after) {
      let query = collection
        .where('beneficiaryId', '==', beneficiaryId)
        .orderBy(FieldPath.documentId())
      if (after) query = query.startAfter(after)
      const { docs } = await transaction.get(query.limit(31))
      return {
        records: docs.slice(0, 30).map((doc) => doc.data() as Disbursement),
        nextCursor: docs.length > 30 ? docs[29]!.id : null,
      }
    },
    create(record) {
      transaction.create(ref(record.enterpriseId, record.id), {
        ...record,
        scopeKey: scopeKey(record),
      })
    },
    save(record) {
      transaction.set(ref(record.enterpriseId, record.id), {
        ...record,
        scopeKey: scopeKey(record),
      })
    },
  }
}
