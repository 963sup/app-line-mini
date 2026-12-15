import { firestoreFiles as sourceFirestoreFiles } from '../../../../infrastructure/persistence/content/firestore/files.server.ts'
import { firestoreRepositories } from '../../repository/firestore/repository.server.ts'

/** Bind only the source dependencies required by the persistence adapter. */
export const firestoreFiles = sourceFirestoreFiles.bind(undefined, firestoreRepositories)
