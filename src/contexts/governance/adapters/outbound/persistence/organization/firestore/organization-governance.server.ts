import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { governedAccountKind } from '../../../../../contracts/organization-persistence.api.ts'

export async function affiliatedOrganizations(scope: TransactionScope, accountId: string) {
  const { db, transaction: tx } = firestoreTransaction(scope)
  const result = await tx.get(db.collection('accounts').where('enterpriseId', '==', accountId))
  return result.docs
    .filter((doc) => governedAccountKind(doc.id) === 'Organization')
    .map((doc) => ({
      id: doc.id,
      name: String(doc.get('name') || doc.id),
      version: Number(doc.get('version')),
      members: (doc.get('members') ?? []) as Array<string>,
      directOwners: (doc.get('directOwners') ?? []) as Array<string>,
      linkedTeams: (doc.get('linkedTeams') ?? []) as Array<string>,
    }))
}

export async function governedAccountIds(scope: TransactionScope, id: string) {
  const { db, transaction: tx } = firestoreTransaction(scope)
  const result = await tx.get(db.collection('accounts').where('enterpriseId', '==', id))
  return result.docs
    .map((doc) => doc.id)
    .filter((candidateId) => governedAccountKind(candidateId) === 'Organization')
}
