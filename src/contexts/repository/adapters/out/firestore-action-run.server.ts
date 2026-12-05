import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { issueClosureWorkflow, type AchievementRun, type IssueClosed } from '../../contracts/index.ts'

export function recordIssueClosure(db: Firestore, tx: Transaction, trigger: IssueClosed) {
  const run: AchievementRun = {
    trigger,
    workflow: issueClosureWorkflow.id,
    workflowVersion: 1,
    conclusion: 'success',
    result: 'recorded',
  }
  tx.create(
    db
      .collection('repositories')
      .doc(trigger.repositoryId)
      .collection('actionRuns')
      .doc(trigger.id),
    run,
  )
}
