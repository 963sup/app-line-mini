import {
  firestoreActionRunCount,
  firestoreActionRuns,
} from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-action-run.server.ts'
import { firestoreRepositories } from './repository-main.server.ts'

export {
  recordIssueClosure,
  recordClosureAttempt,
} from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-action-run.server.ts'

/** Bind the shared Repository dependency; persistence and queries belong to Infrastructure. */
const firestoreActionRunsWithSource = firestoreActionRuns.bind(undefined, firestoreRepositories)
const firestoreActionRunCountWithSource = firestoreActionRunCount.bind(
  undefined,
  firestoreRepositories,
)
export {
  firestoreActionRunsWithSource as firestoreActionRuns,
  firestoreActionRunCountWithSource as firestoreActionRunCount,
}
