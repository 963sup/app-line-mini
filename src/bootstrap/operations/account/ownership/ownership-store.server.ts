import { firestoreOwnership } from '../../../../infrastructure/persistence/account/firestore/ownership.server.ts'
import type { Firestore } from 'firebase-admin/firestore'
import { hasOwnedProjects } from '../../project/collaboration.server.ts'
import { hasOwnedRepositories } from '../../repository/collaboration.server.ts'

export function accountOwnershipStore(db: Firestore) {
  const store = firestoreOwnership(db)
  return {
    ...store,
    remove(id: string, version: number) {
      return store.remove(
        id,
        version,
        async (scope, ownerId) =>
          (await hasOwnedRepositories(scope, ownerId)) || (await hasOwnedProjects(scope, ownerId)),
      )
    },
  }
}
