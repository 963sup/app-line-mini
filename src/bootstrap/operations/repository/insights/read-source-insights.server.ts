import type { Principal } from '../../../../core/identity/principal.ts'
import { readSourceInsights } from '../../../../contexts/collaboration/repository/contracts/application.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreSourceInsights } from '../../../dependencies/repository/firestore/source-insights.server.ts'

export function readSourceInsightsForActor(
  actor: Principal,
  input: Parameters<typeof readSourceInsights>[1],
) {
  return readSourceInsights(
    actor.subject,
    input,
    firestoreSourceInsights(adminFirestore()),
    Date.now(),
  )
}
