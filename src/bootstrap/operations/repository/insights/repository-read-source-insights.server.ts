import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { readSourceInsights } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreSourceInsights } from '../../../dependencies/repository/firestore/repository-source-insights.server.ts'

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
