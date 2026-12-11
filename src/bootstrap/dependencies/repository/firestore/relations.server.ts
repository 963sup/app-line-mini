import { firestoreRelations } from '../../../../infrastructure/persistence/repository/firestore/relations.server.ts'
import { firestoreRepositories } from './repository.server.ts'

/** Bind the shared Repository dependency; persistence and queries belong to Infrastructure. */
export const firestoreRelationsWithSource = firestoreRelations.bind(
  undefined,
  firestoreRepositories,
)
export { firestoreRelationsWithSource as firestoreRelations }
