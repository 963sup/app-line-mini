import { firestoreUnitOfWork } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { stageProfileRemoval } from '../../../../contexts/governance/contracts/iam-application.api.ts'
import { profileRemovalStore } from '../../../../infrastructure/persistence/iam/firestore/iam-profile.server.ts'
import { hasOwnedProjects } from '../../../operations/project/project-collaboration.server.ts'
import {
  hasOwnedRepositories,
  prepareRepositoryAccountRemoval,
} from '../../../operations/repository/repository-collaboration.server.ts'
import { prepareThreadRemoval } from '../../../operations/repository/repository-remove-assignment-notices.server.ts'

export {
  renameFirestoreProfile,
  writeFirestoreProfileStatus,
  writeFirestoreInterfaceLocale,
  readFirestoreInterfaceLocale,
} from '../../../../infrastructure/persistence/iam/firestore/iam-profile.server.ts'

/** Compose the participating source owners for account removal. */
export function stageFirestoreProfileRemoval(uid: string) {
  return firestoreUnitOfWork().run((scope) =>
    stageProfileRemoval({
      ...profileRemovalStore(scope, uid),
      hasOwnedProjects: () => hasOwnedProjects(scope, uid),
      hasOwnedRepositories: () => hasOwnedRepositories(scope, uid),
      prepareRepositoryAccountRemoval: () => prepareRepositoryAccountRemoval(scope, uid),
      prepareThreadRemoval: () => prepareThreadRemoval(scope, uid),
    }),
  )
}
