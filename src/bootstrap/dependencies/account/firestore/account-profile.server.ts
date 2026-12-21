import { removeGistLibrary } from '../../../../contexts/collaboration/adapters/outbound/persistence/gist/firestore/gist-gists.server.ts'
import { prepareFollowRemoval } from '../../../../contexts/engagement/adapters/outbound/persistence/social/firestore/social-follow.server.ts'
import { prepareChatRemoval } from '../../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-chat-link.server.ts'
import { firestoreUnitOfWork } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { stageProfileRemoval } from '../../../../contexts/governance/contracts/iam-application.api.ts'
import { profileRemovalStore } from '../../../../contexts/governance/adapters/outbound/persistence/iam/firestore/iam-profile.server.ts'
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
} from '../../../../contexts/governance/adapters/outbound/persistence/iam/firestore/iam-profile.server.ts'

/** Compose the participating source owners for account removal. */
export function stageFirestoreProfileRemoval(uid: string) {
  return firestoreUnitOfWork().run((scope) =>
    stageProfileRemoval({
      ...profileRemovalStore(
        scope,
        uid,
        prepareChatRemoval,
        removeGistLibrary,
        prepareFollowRemoval,
      ),
      hasOwnedProjects: () => hasOwnedProjects(scope, uid),
      hasOwnedRepositories: () => hasOwnedRepositories(scope, uid),
      prepareRepositoryAccountRemoval: () => prepareRepositoryAccountRemoval(scope, uid),
      prepareThreadRemoval: () => prepareThreadRemoval(scope, uid),
    }),
  )
}
