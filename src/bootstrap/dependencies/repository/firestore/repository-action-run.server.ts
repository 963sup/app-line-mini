import {
  firestoreActionRunCount as sourceActionRunCount,
  firestoreActionRuns as sourceActionRuns,
} from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-action-run.server.ts'
import { firestoreRepositories } from './repository-main.server.ts'

export {
  recordIssueClosure,
  recordClosureAttempt,
} from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-action-run.server.ts'

/** Bind the shared Repository dependency; persistence and queries belong to Infrastructure. */
export const firestoreActionRuns = sourceActionRuns.bind(undefined, firestoreRepositories)
export const firestoreActionRunCount = sourceActionRunCount.bind(undefined, firestoreRepositories)
