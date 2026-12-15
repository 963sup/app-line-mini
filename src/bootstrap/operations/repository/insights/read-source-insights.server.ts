import type { Principal } from '../../../../core/identity/principal.ts'
import { readSourceInsights } from '../../../../contexts/repository/contracts/application.ts'
import type { InsightScope } from '../../../../contexts/repository/contracts/application.ts'
import { adminFirestore } from '../../../../infrastructure/index.server.ts'
import { firestoreSourceInsights } from '../../../dependencies/repository/firestore/source-insights.server.ts'

export function readSourceInsightsForActor(
  actor: Principal,
  input: InsightScope & { section: 'community' | 'traffic' | 'dependency' | 'actions' },
) {
  return readSourceInsights(
    actor.subject,
    input,
    firestoreSourceInsights(adminFirestore()),
    Date.now(),
  )
}
