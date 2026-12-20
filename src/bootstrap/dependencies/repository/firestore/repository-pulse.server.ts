import type { Firestore } from 'firebase-admin/firestore'
import { readPulse } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { withRepositoryPulseFacts } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-pulse.server.ts'
import { firestoreRepositories } from './repository-main.server.ts'

/** Compose the source query with its transaction-scoped facts. */
export function readRepositoryPulse(
  db: Firestore,
  subject: string,
  repositoryId: string,
  days: 7 | 30,
  now = Date.now(),
) {
  return withRepositoryPulseFacts(
    firestoreRepositories,
    db,
    subject,
    repositoryId,
    (access, events) => readPulse(subject, days, now, access, events),
  )
}
