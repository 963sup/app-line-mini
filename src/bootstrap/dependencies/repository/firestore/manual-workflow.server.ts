import { createHash } from 'node:crypto'
import type { Firestore } from 'firebase-admin/firestore'
import type {
  ManualRun,
  WorkflowStore,
  WorkflowReceipt,
  VersionState,
} from '../../../../contexts/repository/contracts/persistence.ts'
import {
  snapshotWorkflow,
  executeManualWorkflow,
} from '../../../../contexts/repository/contracts/persistence.ts'
import { firestoreRepositories } from './repository.server.ts'

export function firestoreManualWorkflow(
  db: Firestore,
  repositoryId: string,
  actorId = '',
  requestId = '',
): WorkflowStore {
  const repositories = firestoreRepositories(db)
  const repo = db.collection('repositories').doc(repositoryId)
  const runs = repo.collection('actionRuns')
  const queue = db.collection('repositoryWorkflowQueue')
  const receipt = db.collection('repositoryWorkflowReceipts').doc(
    createHash('sha256')
      .update(JSON.stringify([repositoryId, actorId, requestId]))
      .digest('hex'),
  )
  return {
    transact: (work) =>
      db.runTransaction(async (tx) =>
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

export async function readManualWorkflow(
  db: Firestore,
  subject: string,
  ownerId: string,
  repositoryId: string,
) {
  return firestoreManualWorkflow(db, repositoryId).transact(async (tx) => {
    const access = await tx.access(subject)
    if (!access || access.ownerId !== ownerId) return { status: 'not-found' } as const
    return {
      status: 'ok',
      enabled: access.enabled,
      canManage: access.owner && access.canWrite,
      canRun: access.canWrite,
    } as const
  })
}

/** Reuse the existing protected repository retry invocation; bounded work per sweep. */
export async function retryManualWorkflows(db: Firestore) {
  const rows = await db.collection('repositoryWorkflowQueue').orderBy('queuedAt').limit(20).get()
  const results = await Promise.allSettled(
    rows.docs.map((doc) => {
      const { repositoryId, runId } = doc.data() as { repositoryId: string; runId: string }
      return executeManualWorkflow(
        { repositoryId },
        runId,
        firestoreManualWorkflow(db, repositoryId),
      )
    }),
  )
  return results.filter((r) => r.status === 'rejected').length
}
