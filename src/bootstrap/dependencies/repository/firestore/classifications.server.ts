import { firestoreClassifications as sourceClassifications } from '../../../../infrastructure/persistence/repository/firestore/classifications.server.ts'
import { firestoreRepositories } from './repository.server.ts'

/** Bind the shared Repository dependency; persistence and queries belong to Infrastructure. */
export const firestoreClassifications = sourceClassifications.bind(undefined, firestoreRepositories)
