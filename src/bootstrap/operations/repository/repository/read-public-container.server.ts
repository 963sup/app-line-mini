import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import { readPublicRepositorySummary as readSummary } from '../../../../contexts/collaboration/repository/contracts/application.ts'
import type { Locator } from '../../../../contexts/collaboration/repository/contracts/application.ts'

export function readPublicRepositorySummary(input: Locator) {
  const store = firestoreRepositories(adminFirestore())
  return readSummary(input, ({ id }) => store.publicSummarySource(id))
}
