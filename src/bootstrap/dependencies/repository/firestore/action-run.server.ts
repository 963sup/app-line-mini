import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { LoadActionRuns } from '../../../../contexts/repository/contracts/persistence.ts'
import {
  issueClosureWorkflow,
  type AchievementRun,
  type IssueClosed,
} from '../../../../contexts/repository/contracts/index.ts'

import { firestoreRepositories } from './repository.server.ts'

function actionRuns(db: Firestore, repositoryId: string) {
  return db.collection('repositories').doc(repositoryId).collection('actionRuns')
}

export function recordIssueClosure(db: Firestore, tx: Transaction, trigger: IssueClosed) {
  const run: AchievementRun = {
    trigger,
    workflow: issueClosureWorkflow.id,
    workflowVersion: 1,
    conclusion: 'success',
    result: 'recorded',
  }
  tx.create(actionRuns(db, trigger.repositoryId).doc(trigger.id), run)
}

export function firestoreActionRuns(db: Firestore): LoadActionRuns {
  const repositories = firestoreRepositories(db)
  return (subject, { ownerId, repositoryId, runId, workflows }) =>
    db.runTransaction(
      async (transaction) => {
        const repository = await repositories.readable(repositoryId, subject, transaction)
        if (repository?.ownerId !== ownerId) return undefined
        if (!workflows.length) return []
        const ref = actionRuns(db, repositoryId)
        if (runId) {
          const snapshot = await transaction.get(ref.doc(runId))
          return snapshot.exists ? [snapshot.data() as AchievementRun] : []
        }
        const snapshots = await transaction.get(
          ref.where('workflow', 'in', workflows).orderBy('trigger.occurredAt', 'desc').limit(50),
        )
        return snapshots.docs.map((doc) => doc.data() as AchievementRun)
      },
      { readOnly: true },
    )
}

export function countRecentActionRuns(
  db: Firestore,
  subject: string,
  repositoryId: string,
  workflows: readonly string[],
  now = Date.now(),
) {
  return db.runTransaction(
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
