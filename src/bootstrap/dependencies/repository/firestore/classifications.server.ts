import { firestoreClassifications } from '../../../../infrastructure/persistence/repository/firestore/classifications.server.ts'
import { firestoreRepositories } from './repository.server.ts'

/** Bind the shared Repository dependency; persistence and queries belong to Infrastructure. */
export const firestoreClassificationsWithSource = firestoreClassifications.bind(
  undefined,
  firestoreRepositories,
)
export { firestoreClassificationsWithSource as firestoreClassifications }
