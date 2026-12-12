import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase/admin/firestore/unit-of-work.server.ts'
import type { Firestore } from 'firebase-admin/firestore'
import type {
  ManualRun,
  WorkflowStore,
  WorkflowReceipt,
  VersionState,
} from '../../../../contexts/repository/contracts/persistence.ts'
import { snapshotWorkflow } from '../../../../contexts/repository/contracts/persistence.ts'
import type { RepositoryProvider } from './repository.server.ts'

export function firestoreManualWorkflow(
  firestoreRepositories: RepositoryProvider,
  db: Firestore,
  repositoryId: string,
  actorId = '',
  requestId = '',
): WorkflowStore {
  const repositories = firestoreRepositories(db)
  const repo = db.collection('repositories').doc(repositoryId)
  const runs = repo.collection('actionRuns')
  const queue = db.collection('repositoryWorkflowQueue')
  const receipt = db
    .collection('repositoryWorkflowReceipts')
    .doc(stableTupleKey([repositoryId, actorId, requestId]))
  return {
    transact: (work) =>
      runFirestoreTransaction(db, async (tx) =>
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
          state: async () =>
            (await tx.get(db.collection('repositoryVersionControls').doc(repositoryId))).data() as
              VersionState | undefined,
          run: async (id) => {
            const data = (await tx.get(runs.doc(id))).data()
            return data?.workflow === snapshotWorkflow && data.trigger?.type === 'workflow_dispatch'
              ? (data as ManualRun)
              : undefined
          },
          receipt: async () => (await tx.get(receipt)).data() as WorkflowReceipt | undefined,
          save: (plan) => {
            if (plan.enabled !== undefined)
              tx.update(repo, { snapshotWorkflowEnabled: plan.enabled })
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
        }),
      ),
  }
}

export async function pendingManualWorkflows(db: Firestore) {
  const rows = await db.collection('repositoryWorkflowQueue').orderBy('queuedAt').limit(20).get()
  return rows.docs.map((doc) => doc.data() as { repositoryId: string; runId: string })
}
