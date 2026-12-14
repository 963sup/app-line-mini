import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase/admin/firestore/unit-of-work.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import type {
  RepositoryEventBus,
  CollaborationEvent,
} from '../../../../contexts/repository/contracts/index.ts'
import {
  withFirestoreTransactionScope,
  firestoreTransaction,
} from '../../../integrations/firebase/admin/firestore/transaction-scope.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  VersionScope,
  VersionState,
  VersionReceipt,
  VersionStore,
  VersionReader,
} from '../../../../contexts/repository/contracts/persistence.ts'
import type { RepositoryProvider } from './repository.server.ts'

/** Transaction-backed source adapter for the bounded data-history slice. */
export function firestoreVersionControl(
  firestoreRepositories: RepositoryProvider,
  publisher: Pick<RepositoryEventBus<TransactionScope>, 'publish'>,
  db: Firestore,
  scope: VersionScope,
  requestId = '',
  bus?: RepositoryEventBus<TransactionScope>,
): VersionStore & { readerForScope(scope: TransactionScope): VersionReader } {
  const states = db.collection('repositoryVersionControls')
  const receipts = db.collection('repositoryVersionReceipts')
  const repositories = firestoreRepositories(db)
  const receiptRef = receipts.doc(stableTupleKey([scope.repositoryId, scope.subject, requestId]))

  /** Both access decisions and history reads use the same native transaction snapshot. */
  function reader(tx: Transaction): VersionReader {
    return {
      access: async (id, subject) => {
        const scope = await repositories.readableScope(tx, id, subject)
        if (!scope) return
        return {
          ownerId: scope.repository.ownerId,
          ...(scope.repository.metadata ? { metadata: scope.repository.metadata } : {}),
          ownerGeneration: scope.repository.ownerGeneration ?? 0,
          canRead: true,
          canWrite: scope.canWrite,
          owner: scope.ownerAccess?.canManage === true,
          archived: scope.repository.archived === true,
        }
      },
      state: async (id) => (await tx.get(states.doc(id))).data() as VersionState | undefined,
      forks: async (id, subject) => {
        const result = await tx.get(
          states
            .where('fork.parentRepositoryId', '==', id)
            .limit(33)
            .select('repositoryId', 'fork.createdAt'),
        )
        // This is a bounded candidate list; inaccessible forks are never disclosed.
        const rows = []
        for (const doc of result.docs.slice(0, 32)) {
          const repo = await repositories.readable(doc.id, subject, tx)
          if (repo)
            rows.push({
              repositoryId: doc.id,
              ownerId: repo.ownerId,
              name: repo.name,
              createdAt: doc.get('fork.createdAt') as number,
              updatedAt: doc.updateTime.toMillis(),
            })
        }
        return rows.sort(
          (a, b) => b.createdAt - a.createdAt || a.repositoryId.localeCompare(b.repositoryId),
        )
      },
    }
  }
  return {
    readerForScope: (scope) => reader(firestoreTransaction(scope).transaction),
    read: (work) => runFirestoreTransaction(db, (tx) => work(reader(tx)), { readOnly: true }),
    write: async (work) => {
      const committed = await runFirestoreTransaction(db, async (tx) => {
        let event: CollaborationEvent | undefined
        const result = await work({
          ...reader(tx),
          receipt: async () => (await tx.get(receiptRef)).data() as VersionReceipt | undefined,
          save: async (plan) => {
            if (plan.newRepository) {
              const { repository, version } = plan.newRepository
              if (
                repository.owner.kind !== 'User' ||
                repository.owner.id !== scope.subject ||
                plan.states.some((state) => state.repositoryId === repository.id) ||
                version.branches[0]?.createdBy !== scope.subject
              )
                return false
              if (!(await repositories.createInTransaction(tx, plan.newRepository))) return false
            }
            if (plan.metadata)
              tx.update(db.collection('repositories').doc(scope.repositoryId), {
                metadata: plan.metadata,
              })
            for (const state of plan.states) tx.set(states.doc(state.repositoryId), state)
            tx.create(receiptRef, plan.receipt)
            if (plan.event) {
              const fact = plan.event
              await withFirestoreTransactionScope(db, tx, (scope) =>
                (bus ?? publisher).publish(scope, fact),
              )
              event = fact
            }
            return true
          },
        })
        return { result, event }
      })
      if (bus && committed.event) await bus.dispatch(committed.event)
      return committed.result
    },
  }
}
