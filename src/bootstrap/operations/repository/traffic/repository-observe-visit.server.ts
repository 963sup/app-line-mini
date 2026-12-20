import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { observeVisit } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import type { ObserveVisit } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreSourceInsights } from '../../../dependencies/repository/firestore/repository-source-insights.server.ts'

export function observeVisitForActor(actor: Principal, input: ObserveVisit) {
  return observeVisit(actor.subject, input, firestoreSourceInsights(adminFirestore()), Date.now())
}
