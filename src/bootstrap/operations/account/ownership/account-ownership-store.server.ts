import { firestoreUnitOfWork } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { stageAccountRemoval } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import {
  accountRemovalStore,
  firestoreOwnership,
} from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-ownership.server.ts'
import type { Firestore } from 'firebase-admin/firestore'
import { hasOwnedProjects } from '../../project/project-collaboration.server.ts'
import { hasOwnedRepositories } from '../../repository/repository-collaboration.server.ts'

export function accountOwnershipStore(db: Firestore) {
  const store = firestoreOwnership(db)
  return {
    ...store,
    remove(id: string, version: number) {
      return firestoreUnitOfWork(db).run((scope) =>
        stageAccountRemoval(version, {
          ...accountRemovalStore(scope, id),
          hasOwnedRepositories: () => hasOwnedRepositories(scope, id),
          hasOwnedProjects: () => hasOwnedProjects(scope, id),
        }),
      )
    },
  }
}
