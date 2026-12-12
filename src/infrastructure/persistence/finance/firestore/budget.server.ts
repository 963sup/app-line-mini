import { createHash } from 'node:crypto'
import { FieldPath } from 'firebase-admin/firestore'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import type {
  Budget,
  BudgetScope,
  BudgetReceipt,
  BudgetStore,
} from '../../../../contexts/finance/contracts/persistence.ts'
import { firestoreTransaction } from '../../../integrations/firebase/admin/firestore/transaction-scope.server.ts'

function key(parts: (string | number | null)[]) {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex')
}

/** Finance owns budget capacity and immutable operation receipts; never writes Points documents. */
export function firestoreBudget(scope: TransactionScope): BudgetStore {
  const { db, transaction } = firestoreTransaction(scope)
  const budgets = db.collection('financeBudgets')
  const receipts = db.collection('financeBudgetReceipts')
  const budgetRef = (target: BudgetScope, affiliationVersion = 0, ownerGeneration = 0) =>
    budgets.doc(
      key([
        target.enterpriseId,
        target.organizationId ?? null,
        target.repositoryId ?? null,
        affiliationVersion,
        ownerGeneration,
      ]),
    )
  const receiptRef = (enterpriseId: string, requestId: string) =>
    receipts.doc(key([enterpriseId, requestId]))
  return {
    async read(target, affiliationVersion, ownerGeneration) {
      return (
        await transaction.get(budgetRef(target, affiliationVersion, ownerGeneration))
      ).data() as Budget | undefined
    },
    async listChildren(parent, affiliationVersion, after) {
      let query = budgets
        .where('parentKey', '==', budgetRef(parent, affiliationVersion).id)
        .orderBy(FieldPath.documentId())
      if (after) query = query.startAfter(after)
      const { docs } = await transaction.get(query.limit(31))
      return {
        records: docs.slice(0, 30).map((doc) => doc.data() as Budget),
        nextCursor: docs.length > 30 ? docs[29]!.id : null,
      }
    },
    async readReceipt(enterpriseId, requestId) {
      return (await transaction.get(receiptRef(enterpriseId, requestId))).data() as
        BudgetReceipt | undefined
    },
    save(record) {
      const parent = record.repositoryId
        ? { enterpriseId: record.enterpriseId, organizationId: record.organizationId }
        : { enterpriseId: record.enterpriseId }
      transaction.set(budgetRef(record, record.affiliationVersion, record.ownerGeneration), {
        ...record,
        ...(record.organizationId && {
          parentKey: budgetRef(parent, record.repositoryId ? record.affiliationVersion : 0).id,
        }),
      })
    },
    createReceipt(enterpriseId, receipt) {
      transaction.create(receiptRef(enterpriseId, receipt.requestId), receipt)
    },
  }
}
