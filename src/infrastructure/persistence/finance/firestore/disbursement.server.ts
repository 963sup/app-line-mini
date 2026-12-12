import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { documentIdPage } from '../../firestore/document-id-page.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import type {
  BudgetScope,
  Disbursement,
  DisbursementStore,
} from '../../../../contexts/finance/contracts/persistence.ts'
import { firestoreTransaction } from '../../../integrations/firebase/admin/firestore/transaction-scope.server.ts'

const scopeKey = (target: BudgetScope & { affiliationVersion: number; ownerGeneration: number }) =>
  stableTupleKey([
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
  const ref = (enterpriseId: string, id: string) =>
    collection.doc(stableTupleKey([enterpriseId, id]))
  return {
    async read(enterpriseId, id) {
      return (await transaction.get(ref(enterpriseId, id))).data() as Disbursement | undefined
    },
    async list(target, beneficiaryId, after) {
      let query = collection.where('scopeKey', '==', scopeKey(target))
      if (beneficiaryId) query = query.where('beneficiaryId', '==', beneficiaryId)
      const { documents, nextCursor } = await documentIdPage(transaction, query, after)
      return { records: documents.map((doc) => doc.data() as Disbursement), nextCursor }
    },
    async listOwn(beneficiaryId, after) {
      const source = collection.where('beneficiaryId', '==', beneficiaryId)
      const { documents, nextCursor } = await documentIdPage(transaction, source, after)
      return { records: documents.map((doc) => doc.data() as Disbursement), nextCursor }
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
