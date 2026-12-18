import { adminFirestore } from '../../../../infrastructure/index.server.ts'
import { firestoreActionRuns } from '../../../dependencies/repository/firestore/action-run.server.ts'
import { readActionRuns } from '../../../../contexts/repository/contracts/application.ts'

export function readRepositoryActionRuns(
  subject: string,
  query: Parameters<typeof readActionRuns>[1],
) {
  return readActionRuns(subject, query, firestoreActionRuns(adminFirestore()))
}
