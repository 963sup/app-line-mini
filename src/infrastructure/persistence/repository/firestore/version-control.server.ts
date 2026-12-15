import { markChange } from './mark-change.server.ts'
import { loadHistory, storeHistory } from './version-bodies.server.ts'
import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import type {
  CollaborationEvent,
  RepositoryEventBus,
} from '../../../../contexts/repository/contracts/index.ts'
import {
  firestoreTransaction,
  withFirestoreTransactionScope,
} from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  VersionReader,
  VersionReceipt,
  VersionScope,
  VersionStore,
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
): VersionStore & { readerForScope: (scope: TransactionScope) => VersionReader } {
  const states = db.collection('repositoryVersionControls')
  const receipts = db.collection('repositoryVersionReceipts')
  const repositories = firestoreRepositories(db)
  const receiptRef = receipts.doc(stableTupleKey([scope.repositoryId, scope.subject, requestId]))

  const reader = (tx: Transaction) => versionReader(db, repositories, tx)
  return {
    readerForScope: (currentScope) => reader(firestoreTransaction(currentScope).transaction),
    read: (work) => runFirestoreTransaction(db, (tx) => work(reader(tx)), { readOnly: true }),
    write: async (work) => {
      const committed = await runFirestoreTransaction(db, async (tx) => {
        const known = new Map<string, Set<string>>()
        let event: CollaborationEvent | undefined
        const result = await work({
          ...versionReader(db, repositories, tx, known),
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
            for (const state of plan.states) {
              const ref = states.doc(state.repositoryId)
              tx.set(ref, storeHistory(tx, ref, state, known.get(state.repositoryId)))
            }
            const affected = new Set(plan.states.map((state) => state.repositoryId))
            if (plan.metadata || plan.newRepository) affected.add(scope.repositoryId)
            for (const id of affected) markChange(db, tx, id, 'versions')
            tx.create(receiptRef, plan.receipt)
            if (plan.event) {
              const fact = plan.event
              await withFirestoreTransactionScope(db, tx, (currentScope) =>
                (bus ?? publisher).publish(currentScope, fact),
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

/** Both access decisions and history reads use the same native transaction snapshot. */
export function versionReader(
  db: Firestore,
  repositories: ReturnType<RepositoryProvider>,
  tx: Transaction,
  known?: Map<string, Set<string>>,
): VersionReader {
  const states = db.collection('repositoryVersionControls')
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
    state: async (id) => {
      const hashes = new Set<string>()
      known?.set(id, hashes)
      return loadHistory(tx, states.doc(id), hashes)
    },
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
