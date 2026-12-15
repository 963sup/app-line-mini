import {
  countRecentActionRuns,
  firestoreActionRuns,
} from '../../../../infrastructure/persistence/repository/firestore/action-run.server.ts'
import { firestoreRepositories } from './repository.server.ts'

export {
  recordIssueClosure,
  recordClosureAttempt,
} from '../../../../infrastructure/persistence/repository/firestore/action-run.server.ts'

/** Bind the shared Repository dependency; persistence and queries belong to Infrastructure. */
const firestoreActionRunsWithSource = firestoreActionRuns.bind(undefined, firestoreRepositories)
const countRecentActionRunsWithSource = countRecentActionRuns.bind(undefined, firestoreRepositories)
export {
  firestoreActionRunsWithSource as firestoreActionRuns,
  countRecentActionRunsWithSource as countRecentActionRuns,
}
