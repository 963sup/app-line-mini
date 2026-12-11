import { firestoreSourceInsights } from '../../../../infrastructure/persistence/repository/firestore/source-insights.server.ts'
import { firestoreRepositories } from './repository.server.ts'

/** Bind the shared Repository dependency; persistence and queries belong to Infrastructure. */
export const firestoreSourceInsightsWithSource = firestoreSourceInsights.bind(
  undefined,
  firestoreRepositories,
)
export { firestoreSourceInsightsWithSource as firestoreSourceInsights }
