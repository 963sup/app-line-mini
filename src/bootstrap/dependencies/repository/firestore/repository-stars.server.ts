import {
  firestoreStars as sourceFirestoreStars,
  popularRepositories as sourcePopularRepositories,
  repositoryRows as sourceRepositoryRows,
} from '../../../../infrastructure/persistence/repository/firestore/repository-stars.server.ts'
import { firestoreRepositories } from './repository-main.server.ts'
import { latestFilenames } from '../../../../infrastructure/persistence/resource/firestore/resource-file-references.server.ts'

export { prepareStarRemoval } from '../../../../infrastructure/persistence/repository/firestore/repository-stars.server.ts'

/** Bind only the source dependencies required by the persistence adapter. */
export const popularRepositories = sourcePopularRepositories.bind(undefined, firestoreRepositories)
export const repositoryRows = sourceRepositoryRows.bind(undefined, firestoreRepositories)
export const firestoreStars = sourceFirestoreStars.bind(
  undefined,
  firestoreRepositories,
  latestFilenames,
)
