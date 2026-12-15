import { markChange } from './mark-change.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import {
  createDeliveryAttempt,
  internalClosureWorkflow,
  issueClosureRun,
} from '../../../../contexts/repository/contracts/persistence.ts'
import type {
  AttemptObservation,
  LoadActionRuns,
} from '../../../../contexts/repository/contracts/persistence.ts'
import type {
  IssueClosed,
  RepositoryEvent,
  WorkflowRun,
} from '../../../../contexts/repository/contracts/index.ts'

import type { RepositoryProvider } from './repository.server.ts'

function actionRuns(db: Firestore, repositoryId: string) {
  return db.collection('repositories').doc(repositoryId).collection('actionRuns')
}

export function recordIssueClosure(db: Firestore, tx: Transaction, trigger: IssueClosed) {
  markChange(db, tx, trigger.repositoryId, 'actions')
  tx.create(
    actionRuns(db, trigger.repositoryId).doc(trigger.id),
    issueClosureRun(trigger, Date.now()),
  )
}

export function firestoreActionRuns(
  firestoreRepositories: RepositoryProvider,
  db: Firestore,
): LoadActionRuns {
  const repositories = firestoreRepositories(db)
  return (subject, { ownerId, repositoryId, runId, workflows }) =>
    runFirestoreTransaction(
      db,
      async (transaction) => {
        const repository = await repositories.readable(repositoryId, subject, transaction)
        if (repository?.ownerId !== ownerId) return undefined
        if (!workflows.length) return []
        const ref = actionRuns(db, repositoryId)
        if (runId) {
          const snapshot = await transaction.get(ref.doc(runId))
          return snapshot.exists ? [snapshot.data() as WorkflowRun] : []
        }
        const snapshots = await transaction.get(
          ref.where('workflow', 'in', workflows).orderBy('trigger.occurredAt', 'desc').limit(50),
        )
        return snapshots.docs.map((doc) => doc.data() as WorkflowRun)
      },
      { readOnly: true },
    )
}

export function countRecentActionRuns(
  firestoreRepositories: RepositoryProvider,
  db: Firestore,
  subject: string,
  repositoryId: string,
  workflows: ReadonlyArray<string>,
  now = Date.now(),
) {
  return runFirestoreTransaction(
    db,
    async (transaction) => {
      if (!(await firestoreRepositories(db).readable(repositoryId, subject, transaction)))
        return { status: 'not-found' } as const
      if (!workflows.length) return { status: 'no-workflows' } as const
      const usage = actionRuns(db, repositoryId)
        .where('workflow', 'in', workflows)
        .where('trigger.occurredAt', '>=', now - 7 * 86400000)
        .where('trigger.occurredAt', '<=', now)
        .orderBy('trigger.occurredAt', 'desc')
        .count()
      const snapshot = await transaction.get(usage)
      return { status: 'ok', count: snapshot.data().count } as const
    },
    { readOnly: true },
  )
}

/** Observe only actual execution outcomes. The successful receipt and observation commit together. */
export async function recordClosureAttempt(
  db: Firestore,
  tx: Transaction,
  event: RepositoryEvent,
  observation: AttemptObservation,
) {
  if (event.type !== 'issue.closed') return
  const attempt = createDeliveryAttempt({
    ...observation,
    repositoryId: event.repositoryId,
    eventId: event.id,
    workflow: internalClosureWorkflow,
    triggeredAt: event.occurredAt,
  })
  if (!attempt) return
  const ref = db.collection('repositoryActionAttempts').doc(attempt.id)
  // A failed client acknowledgement may follow a successful transaction. Never overwrite success.
  if (attempt.outcome === 'delivery-error' && (await tx.get(ref)).exists) return
  markChange(db, tx, event.repositoryId, 'actions')
  tx.create(ref, { ...attempt, expiresAt: new Date(attempt.startedAt + 30 * 86_400_000) })
}
