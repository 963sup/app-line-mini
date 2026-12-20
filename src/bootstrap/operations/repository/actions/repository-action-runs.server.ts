import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreActionRuns } from '../../../dependencies/repository/firestore/repository-action-run.server.ts'
import { readActionRuns } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'

export function readRepositoryActionRuns(
  subject: string,
  query: Parameters<typeof readActionRuns>[1],
) {
  return readActionRuns(subject, query, firestoreActionRuns(adminFirestore()))
}
