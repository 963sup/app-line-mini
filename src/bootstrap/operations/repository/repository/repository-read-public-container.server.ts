import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository-main.server.ts'
import { readPublicRepositorySummary as readSummary } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import type { Locator } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'

export function readPublicRepositorySummary(input: Locator) {
  const store = firestoreRepositories(adminFirestore())
  return readSummary(input, ({ id }) => store.publicSummarySource(id))
}
