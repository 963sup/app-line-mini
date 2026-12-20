import { firestoreSourceInsights } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-source-insights.server.ts'
import { firestoreRepositories } from './repository-main.server.ts'

/** Bind the shared Repository dependency; persistence and queries belong to Infrastructure. */
const firestoreSourceInsightsWithSource = firestoreSourceInsights.bind(
  undefined,
  firestoreRepositories,
)
export { firestoreSourceInsightsWithSource as firestoreSourceInsights }
