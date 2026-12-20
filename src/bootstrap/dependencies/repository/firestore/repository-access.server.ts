import { firestoreRepositoryAccess as sourceFirestoreRepositoryAccess } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-access.server.ts'
import { firestoreRepositories } from './repository-main.server.ts'
import {
  readAccountOwnership,
  setRepositoryBasePermission,
} from '../../../operations/account/account-collaboration.server.ts'

/** Bind only the source dependencies required by the persistence adapter. */
export const firestoreRepositoryAccess = sourceFirestoreRepositoryAccess.bind(
  undefined,
  firestoreRepositories,
  readAccountOwnership,
  setRepositoryBasePermission,
)
