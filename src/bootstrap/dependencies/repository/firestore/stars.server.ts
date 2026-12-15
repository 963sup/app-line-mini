import type { Firestore } from 'firebase-admin/firestore'
import {
  popularRepositories as sourcePopularRepositories,
  repositoryRows as sourceRepositoryRows,
  firestoreStars as sourceFirestoreStars,
} from '../../../../infrastructure/persistence/repository/firestore/stars.server.ts'
import { firestoreRepositories } from './repository.server.ts'
import { contentFileReferences } from '../../../../infrastructure/persistence/content/firestore/file-references.server.ts'

export { prepareStarRemoval } from '../../../../infrastructure/persistence/repository/firestore/stars.server.ts'

/** Bind only the source dependencies required by the persistence adapter. */
export const popularRepositories = sourcePopularRepositories.bind(undefined, firestoreRepositories)
export const repositoryRows = sourceRepositoryRows.bind(undefined, firestoreRepositories)
export const firestoreStars = sourceFirestoreStars.bind(
  undefined,
  firestoreRepositories,
  (db: Firestore) => contentFileReferences(db).latestFilenames,
)
