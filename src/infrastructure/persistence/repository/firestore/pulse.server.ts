import { runFirestoreTransaction } from '../../../integrations/firebase/admin/firestore/unit-of-work.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { RepositoryEvent } from '../../../../contexts/repository/contracts/index.ts'
import type { RepositoryProvider } from './repository.server.ts'

/** Provide a single read snapshot for the caller's authorized pulse query. */
export function withRepositoryPulseFacts<T>(
  firestoreRepositories: RepositoryProvider,
  db: Firestore,
  subject: string,
  repositoryId: string,
  read: (
    access: Awaited<ReturnType<ReturnType<RepositoryProvider>['permission']>>,
    events: (from: number, until: number) => Promise<RepositoryEvent[]>,
  ) => Promise<T>,
) {
  return runFirestoreTransaction(
    db,
    async (tx) => {
      const access = await firestoreRepositories(db).permission(tx, repositoryId, subject)
      return read(access, async (from, until) => {
        const events = db.collection('repositories').doc(repositoryId).collection('events')
        const snapshot = await tx.get(
          events.where('occurredAt', '>=', from).where('occurredAt', '<', until),
        )
        return snapshot.docs.map((doc) => doc.data() as RepositoryEvent)
      })
    },
    { readOnly: true },
  )
}

export async function recentClosures(
  firestoreRepositories: RepositoryProvider,
  db: Firestore,
  transaction: Transaction,
  repositoryId: string,
  subject: string,
  since: number,
) {
  if (!(await firestoreRepositories(db).readable(repositoryId, subject, transaction))) return []
  const snapshot = await transaction.get(
    db
      .collection('repositories')
      .doc(repositoryId)
      .collection('events')
      .where('type', '==', 'issue.closed')
      .where('occurredAt', '>=', since)
      .orderBy('occurredAt', 'asc')
      .limitToLast(10),
  )
  return snapshot.docs.reverse().map((doc) => ({
    id: doc.id,
    number: Number(doc.get('number')),
    occurredAt: Number(doc.get('occurredAt')),
  }))
}
