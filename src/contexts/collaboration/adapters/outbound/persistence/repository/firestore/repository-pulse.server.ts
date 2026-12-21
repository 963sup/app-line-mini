import { readCompleteView } from '../../../../../../../infrastructure/persistence/firestore/firestore-read-complete-view.server.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import type { Firestore } from 'firebase-admin/firestore'
import type { RepositoryPulseEvent } from '../../../../../contracts/repository-persistence.api.ts'
import type { RepositoryProvider } from './repository-main.server.ts'

/** Provide a single read snapshot for the caller's authorized pulse query. */
export function withRepositoryPulseFacts<T>(
  firestoreRepositories: RepositoryProvider,
  db: Firestore,
  subject: string,
  repositoryId: string,
  read: (
    access: Awaited<ReturnType<ReturnType<RepositoryProvider>['permission']>>,
    events: (from: number, until: number) => Promise<Array<RepositoryPulseEvent>>,
  ) => Promise<T>,
) {
  return runFirestoreTransaction(
    db,
    async (tx) => {
      const access = await firestoreRepositories(db).permission(tx, repositoryId, subject)
      return read(access, async (from, until) => {
        const events = db.collection('repositories').doc(repositoryId).collection('events')
        const snapshot = await readCompleteView(
          tx,
          events.where('occurredAt', '>=', from).where('occurredAt', '<', until),
          5000,
        )
        return snapshot.docs.map((doc) => doc.data() as RepositoryPulseEvent)
      })
    },
    { readOnly: true },
  )
}
