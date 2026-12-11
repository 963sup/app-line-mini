import type { Firestore } from 'firebase-admin/firestore'
import { readPulse } from '../../../../contexts/repository/contracts/application.ts'
import {
  withRepositoryPulseFacts,
  recentClosures as sourceRecentClosures,
} from '../../../../infrastructure/persistence/repository/firestore/pulse.server.ts'
import { firestoreRepositories } from './repository.server.ts'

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
export const recentClosures = sourceRecentClosures.bind(undefined, firestoreRepositories)
