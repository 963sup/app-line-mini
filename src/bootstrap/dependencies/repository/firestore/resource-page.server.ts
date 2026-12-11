import { firestoreRepositoryContentPage } from '../../../../infrastructure/persistence/repository/firestore/resource-page.server.ts'
import { firestoreRepositories } from './repository.server.ts'

/** Bind the shared Repository dependency; persistence and queries belong to Infrastructure. */
export const firestoreRepositoryContentPageWithSource = firestoreRepositoryContentPage.bind(
  undefined,
  firestoreRepositories,
)
export { firestoreRepositoryContentPageWithSource as firestoreRepositoryContentPage }
