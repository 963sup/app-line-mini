import { firestoreVersionControl } from '../../../../infrastructure/persistence/repository/firestore/version-control.server.ts'
import { firestoreRepositories } from './repository.server.ts'

/** Bind the shared Repository dependency; persistence and queries belong to Infrastructure. */
export const firestoreVersionControlWithSource = firestoreVersionControl.bind(
  undefined,
  firestoreRepositories,
)
export { firestoreVersionControlWithSource as firestoreVersionControl }
