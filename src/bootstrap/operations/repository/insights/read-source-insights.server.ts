import type { Principal } from '../../../../core/identity/principal.ts'
import {
  readSourceInsights,
  type InsightScope,
} from '../../../../contexts/repository/contracts/application.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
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
