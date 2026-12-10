import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { listRepositoryParticipants } from '../../../../contexts/repository/contracts/persistence.ts'
import type {
  IssueClosed,
  RepositoryEvent,
} from '../../../../contexts/repository/contracts/index.ts'
import { firestoreRepositories } from './repository.server.ts'
import {
  pulseWindow,
  summarizePulse,
} from '../../../../contexts/repository/contracts/persistence.ts'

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
      const access = await firestoreRepositories(db).permission(tx, repositoryId, subject)
      if (!access?.canRead) return { status: 'not-found' } as const
      const events = db.collection('repositories').doc(repositoryId).collection('events')
      const snapshot = await tx.get(
        events.where('occurredAt', '>=', from).where('occurredAt', '<', until),
      )
      const activities = snapshot.docs.map((doc) => doc.data() as RepositoryEvent)
      const closures = activities.filter(
        (event): event is IssueClosed => event.type === 'issue.closed',
      )
      const participants = listRepositoryParticipants(
        activities,
        (ownerId, actorId) =>
          ownerId === access.ownerId &&
          access.organizationMember &&
          (actorId === subject || access.owner),
      )
      return {
        status: 'ok',
        pulse: { ...summarizePulse(closures, from, until), participants },
      } as const
    },
    { readOnly: true },
  )
}

export async function recentClosures(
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
