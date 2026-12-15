import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { governedAccountKind } from '../../../../contexts/account/contracts/persistence.ts'
import {
  mayManageOwners,
  effectiveMembership,
} from '../../../../contexts/iam/contracts/persistence.ts'
import type { Firestore } from 'firebase-admin/firestore'
import { firestoreOwnership } from '../../../../infrastructure/persistence/account/firestore/ownership.server.ts'

export function readAccountGovernance(db: Firestore, subject: string, accountId: string) {
  const store = firestoreOwnership(db)
  return runFirestoreTransaction(
    db,
    async (tx) => {
      const state = await store.read(accountId, tx)
      if (!state || !mayManageOwners(subject, state)) return { status: 'forbidden' } as const
      if (state.kind === 'Organization') {
        const enterprise = state.enterpriseId ? await store.read(state.enterpriseId, tx) : undefined
        return {
          status: 'ok',
          kind: 'Organization',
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
            const members: string[] = doc.get('members') ?? []
            const directOwners: string[] = doc.get('directOwners') ?? []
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
              linkedTeams: (doc.get('linkedTeams') ?? []) as string[],
            }
          }),
      } as const
    },
    { readOnly: true },
  )
}

export async function governedAccountIds(
  db: Firestore,
  tx: import('firebase-admin/firestore').Transaction,
  id: string,
) {
  const result = await tx.get(db.collection('accounts').where('enterpriseId', '==', id))
  return result.docs.map((doc) => doc.id).filter((id) => governedAccountKind(id) === 'Organization')
}
