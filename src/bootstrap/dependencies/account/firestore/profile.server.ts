import { stageFirestoreProfileRemoval as stage } from '../../../../infrastructure/persistence/account/firestore/profile.server.ts'
import { hasOwnedProjects } from '../../../operations/project/collaboration.server.ts'
import {
  hasOwnedRepositories,
  prepareRepositoryAccountRemoval,
} from '../../../operations/repository/collaboration.server.ts'
import { prepareThreadRemoval } from '../../../operations/notification/remove-assignment-notices.server.ts'
export {
  renameFirestoreProfile,
  writeFirestoreProfileStatus,
  writeFirestoreInterfaceLocale,
  readFirestoreInterfaceLocale,
} from '../../../../infrastructure/persistence/account/firestore/profile.server.ts'

/** Compose the participating source owners for account removal. */
export const stageFirestoreProfileRemoval = stage.bind(undefined, {
  hasOwnedProjects,
  hasOwnedRepositories,
  prepareRepositoryAccountRemoval,
  prepareThreadRemoval,
})
