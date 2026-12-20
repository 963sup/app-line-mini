import { firestoreRelations } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-relations.server.ts'
import { firestoreRepositories } from './repository-main.server.ts'

/** Bind the shared Repository dependency; persistence and queries belong to Infrastructure. */
const firestoreRelationsWithSource = firestoreRelations.bind(undefined, firestoreRepositories)
export { firestoreRelationsWithSource as firestoreRelations }
