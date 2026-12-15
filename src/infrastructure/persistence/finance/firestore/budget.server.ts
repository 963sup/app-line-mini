import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { documentIdPage } from '../../firestore/document-id-page.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import type {
  Budget,
  BudgetScope,
  BudgetReceipt,
  BudgetStore,
} from '../../../../contexts/finance/contracts/persistence.ts'
import { firestoreTransaction } from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'

/** Finance owns budget capacity and immutable operation receipts; never writes Points documents. */
export function firestoreBudget(scope: TransactionScope): BudgetStore {
  const { db, transaction } = firestoreTransaction(scope)
  const budgets = db.collection('financeBudgets')
  const receipts = db.collection('financeBudgetReceipts')
  const budgetRef = (target: BudgetScope, affiliationVersion = 0, ownerGeneration = 0) =>
    budgets.doc(
      stableTupleKey([
        target.enterpriseId,
        target.organizationId ?? null,
        target.repositoryId ?? null,
        affiliationVersion,
        ownerGeneration,
      ]),
    )
  const receiptRef = (enterpriseId: string, requestId: string) =>
    receipts.doc(stableTupleKey([enterpriseId, requestId]))
  return {
    async read(target, affiliationVersion, ownerGeneration) {
      return (
        await transaction.get(budgetRef(target, affiliationVersion, ownerGeneration))
      ).data() as Budget | undefined
    },
    async listChildren(parent, affiliationVersion, after) {
      const source = budgets.where('parentKey', '==', budgetRef(parent, affiliationVersion).id)
      const { documents, nextCursor } = await documentIdPage(transaction, source, after)
      return { records: documents.map((doc) => doc.data() as Budget), nextCursor }
    },
    async recentRates(budget) {
      const key = budgetRef(budget, budget.affiliationVersion, budget.ownerGeneration).id
      const page = await transaction.get(
        receipts.where('rateKey', '==', key).orderBy('budgetVersion', 'desc').limit(10),
      )
      return page.docs.flatMap((doc) => {
        const { actorId, budgetVersion, rateChange } = doc.data() as BudgetReceipt
        return rateChange &&
          budgetRef(rateChange, rateChange.affiliationVersion, rateChange.ownerGeneration).id ===
            key
          ? [{ actorId, budgetVersion, rate: rateChange.rate, changedAt: rateChange.changedAt }]
          : []
      })
    },
    async readReceipt(enterpriseId, requestId) {
      return (await transaction.get(receiptRef(enterpriseId, requestId))).data() as
        | BudgetReceipt
        | undefined
    },
    save(record) {
      const parent =
        record.repositoryId && record.organizationId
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
      const change = receipt.rateChange
      transaction.create(receiptRef(enterpriseId, receipt.requestId), {
        ...receipt,
        ...(change && {
          rateKey: budgetRef(change, change.affiliationVersion, change.ownerGeneration).id,
        }),
      })
    },
  }
}
