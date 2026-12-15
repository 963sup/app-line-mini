import { markChange } from './mark-change.server.ts'
import { loadHistory } from './version-bodies.server.ts'
import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { firestoreTransaction } from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  ManualRun,
  WorkflowReceipt,
  WorkflowStore,
  WorkflowTriggerConfiguration,
} from '../../../../contexts/repository/contracts/persistence.ts'
import { snapshotWorkflow } from '../../../../contexts/repository/contracts/persistence.ts'
import type { RepositoryProvider } from './repository.server.ts'

export function firestoreManualWorkflow(
  firestoreRepositories: RepositoryProvider,
  db: Firestore,
  repositoryId: string,
  actorId = '',
  requestId = '',
  atomic?: TransactionScope,
): WorkflowStore {
  const repositories = firestoreRepositories(db)
  const repo = db.collection('repositories').doc(repositoryId)
  const runs = repo.collection('actionRuns')
  const queue = db.collection('repositoryWorkflowQueue')
  const receipt = db
    .collection('repositoryWorkflowReceipts')
    .doc(stableTupleKey([repositoryId, actorId, requestId]))
  return {
    transact: (work) => {
      const perform = (tx: Transaction) =>
        work({
          access: async (subject) => {
            const scope = await repositories.readableScope(tx, repositoryId, subject)
            if (!scope) return
            return {
              ownerId: scope.repository.ownerId,
              ownerGeneration: scope.repository.ownerGeneration ?? 0,
              canRead: true,
              canWrite: scope.canWrite,
              owner: scope.ownerAccess?.canManage === true,
              archived: scope.repository.archived === true,
              enabled: scope.repository.snapshotWorkflowEnabled !== false,
            }
          },
          configuration: async () =>
            (await tx.get(repo)).get('snapshotWorkflowTriggers') as
              | WorkflowTriggerConfiguration
              | undefined,
          state: () =>
            loadHistory(tx, db.collection('repositoryVersionControls').doc(repositoryId)),
          run: async (id) => {
            const data = (await tx.get(runs.doc(id))).data()
            return data?.workflow === snapshotWorkflow &&
              ['workflow_dispatch', 'schedule', 'issue.closed'].includes(data.trigger?.type)
              ? (data as ManualRun)
              : undefined
          },
          receipt: async () => (await tx.get(receipt)).data() as WorkflowReceipt | undefined,
          save: (plan) => {
            if (plan.run || plan.enabled !== undefined || plan.configuration)
              markChange(db, tx, repositoryId, 'actions')
            if (plan.enabled !== undefined)
              tx.update(repo, { snapshotWorkflowEnabled: plan.enabled })
            if (plan.configuration)
              tx.update(repo, { snapshotWorkflowTriggers: plan.configuration })
            if (plan.run) {
              tx.set(runs.doc(plan.run.trigger.id), plan.run)
              const item = queue.doc(plan.run.trigger.id)
              if (plan.queue === 'enqueue')
                tx.set(item, {
                  repositoryId,
                  runId: plan.run.trigger.id,
                  queuedAt: plan.run.attempts.at(-1)!.queuedAt,
                })
              if (plan.queue === 'remove') tx.delete(item)
            }
            if (plan.receipt) tx.create(receipt, plan.receipt)
          },
        })
      if (atomic) {
        const handles = firestoreTransaction(atomic)
        if (handles.db !== db) throw Error('Workflow transaction scope mismatch')
        return perform(handles.transaction)
      }
      return runFirestoreTransaction(db, perform)
    },
  }
}

export async function pendingManualWorkflows(db: Firestore) {
  const rows = await db.collection('repositoryWorkflowQueue').orderBy('queuedAt').limit(20).get()
  return rows.docs.map((doc) => doc.data() as { repositoryId: string; runId: string })
}

/** Only configured due schedules participate; the bounded cron worker revalidates authority. */
export async function dueWorkflowSchedules(db: Firestore, now: number) {
  const rows = await db
    .collection('repositories')
    .where('snapshotWorkflowTriggers.nextAt', '<=', now)
    .orderBy('snapshotWorkflowTriggers.nextAt')
    .limit(60)
    .get()
  return rows.docs
    .filter((doc) => typeof doc.get('snapshotWorkflowTriggers.nextAt') === 'number')
    .map((doc) => doc.id)
}

/** Join an event consumer's current attempt; never open a nested transaction. */
export function firestoreWorkflowForScope(
  provider: RepositoryProvider,
  scope: TransactionScope,
  repositoryId: string,
) {
  return firestoreManualWorkflow(
    provider,
    firestoreTransaction(scope).db,
    repositoryId,
    '',
    '',
    scope,
  )
}
