import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'
import type { Firestore } from 'firebase-admin/firestore'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import {
  effectiveMembership,
  governedAccountKind,
  mayManageOwners,
} from '../../../../contexts/iam/contracts/persistence.ts'
import { ownershipInScope } from './ownership.server.ts'

export function readAccountGovernance(db: Firestore, subject: string, accountId: string) {
  return runFirestoreTransaction(
    db,
    async (tx, scope) => {
      const store = ownershipInScope(scope)
      const state = await store.read(accountId)
      if (!state || !mayManageOwners(subject, state)) return { status: 'forbidden' } as const
      if (state.kind === 'Organization') {
        const enterprise = state.enterpriseId ? await store.read(state.enterpriseId) : undefined
        return {
          status: 'ok',
          kind: 'Organization',
          organizationOwners: state.directOwners.filter((id) => state.members.includes(id)),
          owners:
            enterprise?.kind === 'Enterprise'
              ? enterprise.directOwners.filter((id) => enterprise.members.includes(id))
              : [],
        } as const
      }
      const result = await tx.get(db.collection('accounts').where('enterpriseId', '==', accountId))
      return {
        status: 'ok',
        kind: 'Enterprise',
        owners: state.directOwners.filter((id) => state.members.includes(id)),
        organizations: result.docs
          .filter((doc) => governedAccountKind(doc.id) === 'Organization')
          .map((doc) => {
            const members: Array<string> = doc.get('members') ?? []
            const directOwners: Array<string> = doc.get('directOwners') ?? []
            return {
              id: doc.id,
              name: String(doc.get('name') || doc.id),
              version: Number(doc.get('version')),
              canEnter: effectiveMembership(
                {
                  members,
                  directOwners,
                  enterpriseId: accountId,
                  linkedTeams: doc.get('linkedTeams'),
                },
                state,
              ).members.includes(subject),
              canManage: mayManageOwners(subject, { members, directOwners }),
              linkedTeams: (doc.get('linkedTeams') ?? []) as Array<string>,
            }
          }),
      } as const
    },
    { readOnly: true },
  )
}

export async function governedAccountIds(scope: TransactionScope, id: string) {
  const { db, transaction: tx } = firestoreTransaction(scope)
  const result = await tx.get(db.collection('accounts').where('enterpriseId', '==', id))
  return result.docs
    .map((doc) => doc.id)
    .filter((candidateId) => governedAccountKind(candidateId) === 'Organization')
}
