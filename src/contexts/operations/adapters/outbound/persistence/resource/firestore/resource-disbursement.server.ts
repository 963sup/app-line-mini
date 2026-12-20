import { budgetKey } from './resource-budget-key.server.ts'
import { AggregateField } from 'firebase-admin/firestore'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { documentIdPage } from '../../../../../../../infrastructure/persistence/firestore/firestore-document-id-page.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import type {
  Disbursement,
  DisbursementStore,
} from '../../../../../contracts/resource-persistence.api.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'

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
      let query = collection.where('scopeKey', '==', budgetKey(target))
      if (beneficiaryId) query = query.where('beneficiaryId', '==', beneficiaryId)
      const { documents, nextCursor } = await documentIdPage(transaction, query, after)
      return { records: documents.map((doc) => doc.data() as Disbursement), nextCursor }
    },
    async pending(enterpriseId, organizationId, affiliationVersion, repositoryId, after) {
      let query = collection
        .where('enterpriseId', '==', enterpriseId)
        .where('organizationId', '==', organizationId)
        .where('affiliationVersion', '==', affiliationVersion)
        .where('state', '==', 'pending')
      if (repositoryId) query = query.where('repositoryId', '==', repositoryId)
      const { documents, nextCursor } = await documentIdPage(transaction, query, after)
      return { records: documents.map((doc) => doc.data() as Disbursement), nextCursor }
    },
    async checkoutSummary(target) {
      const source = collection
        .where('scopeKey', '==', budgetKey(target))
        .where('kind', '==', 'checkout')
      const count = async (state: string) =>
        (await transaction.get(source.where('state', '==', state).count())).data().count
      const [pending, rejected, reversed, executed] = await Promise.all([
        count('pending'),
        count('rejected'),
        count('reversed'),
        transaction.get(
          source
            .where('state', '==', 'executed')
            .aggregate({ count: AggregateField.count(), points: AggregateField.sum('amount') }),
        ),
      ])
      return {
        pending,
        rejected,
        reversed,
        executed: executed.data().count,
        points: executed.data().points,
      }
    },
    async ownCheckouts(beneficiaryId, ids) {
      const source = collection
        .where('beneficiaryId', '==', beneficiaryId)
        .where('kind', '==', 'checkout')
      if (!ids)
        return (await transaction.get(source.orderBy('decidedAt', 'desc').limit(10))).docs.map(
          (doc) => doc.data() as Disbursement,
        )
      const rows: Array<Disbursement> = []
      // Firestore permits at most 30 alternatives in a single IN query.
      for (let offset = 0; offset < ids.length; offset += 30) {
        const group = ids.slice(offset, offset + 30)
        const page = await transaction.get(source.where('id', 'in', group).limit(group.length))
        rows.push(...page.docs.map((doc) => doc.data() as Disbursement))
      }
      return rows
    },
    async listOwn(beneficiaryId, after) {
      const source = collection.where('beneficiaryId', '==', beneficiaryId)
      const { documents, nextCursor } = await documentIdPage(transaction, source, after)
      return { records: documents.map((doc) => doc.data() as Disbursement), nextCursor }
    },
    create(record) {
      transaction.create(ref(record.enterpriseId, record.id), {
        ...record,
        scopeKey: budgetKey(record),
      })
    },
    save(record) {
      transaction.set(ref(record.enterpriseId, record.id), {
        ...record,
        scopeKey: budgetKey(record),
      })
    },
  }
}
