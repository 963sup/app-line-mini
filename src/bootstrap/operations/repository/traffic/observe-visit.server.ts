import type { Principal } from '../../../../core/identity/principal.ts'
import { observeVisit } from '../../../../contexts/collaboration/repository/contracts/application.ts'
import type { ObserveVisit } from '../../../../contexts/collaboration/repository/contracts/application.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreSourceInsights } from '../../../dependencies/repository/firestore/source-insights.server.ts'

export function observeVisitForActor(actor: Principal, input: ObserveVisit) {
  return observeVisit(actor.subject, input, firestoreSourceInsights(adminFirestore()), Date.now())
}
