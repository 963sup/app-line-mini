import { firestoreRepositoryAccess as sourceFirestoreRepositoryAccess } from '../../../../infrastructure/persistence/repository/firestore/access.server.ts'
import { firestoreRepositories } from './repository.server.ts'
import {
  readAccountOwnership,
  setRepositoryBasePermission,
} from '../../../operations/account/collaboration.server.ts'

/** Bind only the source dependencies required by the persistence adapter. */
export const firestoreRepositoryAccess = sourceFirestoreRepositoryAccess.bind(
  undefined,
  firestoreRepositories,
  readAccountOwnership,
  setRepositoryBasePermission,
)
