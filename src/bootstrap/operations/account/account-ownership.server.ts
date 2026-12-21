/** @publicServerContract */
import {
  ownershipServices,
  stageAccountRemoval,
} from '../../../contexts/governance/contracts/organization-application.api.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { personalAccount } from '../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-personal-account.server.ts'
import {
  accountRemovalStore,
  firestoreOwnership,
} from '../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-ownership.server.ts'
import { hasOwnedProjects } from '../project/project-collaboration.server.ts'
import { hasOwnedRepositories } from '../repository/repository-collaboration.server.ts'

export function platformOwnership() {
  return Promise.try(() => {
    const db = adminFirestore()
    return ownershipServices(
      {
        ...firestoreOwnership(db),
        remove(id, version) {
          return firestoreUnitOfWork(db).run((scope) =>
            stageAccountRemoval(version, {
              ...accountRemovalStore(scope, id),
              hasOwnedRepositories: () => hasOwnedRepositories(scope, id),
              hasOwnedProjects: () => hasOwnedProjects(scope, id),
            }),
          )
        },
      },
      undefined,
      async (id) => Boolean(await personalAccount(id)),
    )
  })
}
