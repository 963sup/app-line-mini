import { firestoreRepositoryContentPage } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-resource-page.server.ts'
import { firestoreRepositories } from './repository-main.server.ts'

/** Bind the shared Repository dependency; persistence and queries belong to Infrastructure. */
const firestoreRepositoryContentPageWithSource = firestoreRepositoryContentPage.bind(
  undefined,
  firestoreRepositories,
)
export { firestoreRepositoryContentPageWithSource as firestoreRepositoryContentPage }
