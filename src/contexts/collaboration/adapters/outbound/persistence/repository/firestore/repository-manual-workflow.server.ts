import { FieldValue } from 'firebase-admin/firestore'
import { loadHistory } from './repository-version-bodies.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  ManualRun,
  WorkflowReceipt,
  WorkflowStore,
  WorkflowTriggerConfiguration,
} from '../../../../../contracts/repository-persistence.api.ts'
import { matchesSnapshotTrigger } from '../../../../../contracts/repository-persistence.api.ts'
import type { RepositoryProvider } from './repository-main.server.ts'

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
  const counters = repo.collection('workflowCounters')
  const runs = repo.collection('actionRuns')
  const queue = db.collection('repositoryWorkflowQueue')
  const receipt = db
    .collection('repositoryWorkflowReceipts')
    .doc(stableTupleKey([repositoryId, actorId, requestId]))
  return {
    transact: (work) => {
      const perform = (tx: Transaction) =>
        work({
          lastRunNumber: async (workflow) => {
            const counter = await tx.get(counters.doc(workflow))
            return counter.exists ? counter.get('last') : 0
          },
          access: async (subject) => {
            const scope = await repositories.readableScope(tx, repositoryId, subject)
            if (!scope) return
            return {
              ownerId: scope.repository.ownerId,
              ownerGeneration: scope.repository.ownerGeneration,
              canRead: true,
              canWrite: scope.canWrite,
              owner: scope.ownerAccess?.canManage === true,
              archived: scope.repository.archived === true,
              enabled: scope.repository.snapshotWorkflowEnabled !== false,
            }
          },
          timestamps: async () => {
            const doc = await tx.get(repo)
            if (!doc.createTime) throw Error('Missing repository')
            const createdAt = doc.createTime.toMillis()
            const updatedAt =
              doc.get('snapshotWorkflowUpdatedAt')?.toMillis() ??
              doc.get('snapshotWorkflowTriggers.configuredAt') ??
              createdAt
            return { createdAt, updatedAt: Math.max(createdAt, updatedAt) }
          },
          configuration: async () =>
            (await tx.get(repo)).get('snapshotWorkflowTriggers') as
              | WorkflowTriggerConfiguration
              | undefined,
          state: () =>
            loadHistory(tx, db.collection('repositoryVersionControls').doc(repositoryId)),
          hasRun: async (id) => (await tx.get(runs.doc(id))).exists,
          run: async (id) => {
            const data = (await tx.get(runs.doc(id))).data()
            return matchesSnapshotTrigger(data?.workflow, data?.trigger?.type)
              ? (data as ManualRun)
              : undefined
          },
          receipt: async () => (await tx.get(receipt)).data() as WorkflowReceipt | undefined,
          save: (plan) => {
            if (plan.deleteRunId) {
              // Keep the occurrence key reserved across automatic redeliveries.
              tx.set(runs.doc(plan.deleteRunId), { deleted: true })
              tx.delete(queue.doc(plan.deleteRunId))
            }
            if (plan.enabled !== undefined || plan.configuration)
              tx.update(repo, { snapshotWorkflowUpdatedAt: FieldValue.serverTimestamp() })
            if (plan.enabled !== undefined)
              tx.update(repo, { snapshotWorkflowEnabled: plan.enabled })
            if (plan.configuration)
              tx.update(repo, { snapshotWorkflowTriggers: plan.configuration })
            if (plan.run) {
              if (plan.newRun) {
                tx.set(counters.doc(plan.run.workflow), { last: plan.run.runNumber })
                tx.create(runs.doc(plan.run.trigger.id), plan.run)
              } else tx.set(runs.doc(plan.run.trigger.id), plan.run)
              const item = queue.doc(plan.run.trigger.id)
              if (plan.queue === 'enqueue')
                tx.set(item, {
                  repositoryId,
                  runId: plan.run.trigger.id,
                  attempt: plan.run.attempts.at(-1)!.number,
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
  return rows.docs.map(
    (doc) => doc.data() as { repositoryId: string; runId: string; attempt: number },
  )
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
