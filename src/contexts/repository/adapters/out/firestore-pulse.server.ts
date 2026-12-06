import type { Firestore } from 'firebase-admin/firestore'
import type { IssueClosed } from '../../contracts/index.ts'
import { firestoreRepositories } from './firestore-repository.server.ts'
import { pulseWindow, summarizePulse } from '../../application/queries/read-pulse.ts'

export function readRepositoryPulse(
  db: Firestore,
  subject: string,
  repositoryId: string,
  days: 7 | 30,
  now = Date.now(),
) {
  const { from, until } = pulseWindow(days, now)
  return db.runTransaction(
    async (tx) => {
      if (!(await firestoreRepositories(db).readable(repositoryId, subject, tx)))
        return { status: 'not-found' } as const
      const events = db.collection('repositories').doc(repositoryId).collection('events')
      const snapshot = await tx.get(
        events.where('type', '==', 'issue.closed').where('occurredAt', '>=', from).where('occurredAt', '<', until),
      )
      return {
        status: 'ok',
        pulse: summarizePulse(
          snapshot.docs.map((doc) => doc.data() as IssueClosed),
          from,
          until,
        ),
      } as const
    },
    { readOnly: true },
  )
}
