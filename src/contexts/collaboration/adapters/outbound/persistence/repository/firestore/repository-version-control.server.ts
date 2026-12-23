import { loadHistory, storeHistory } from './repository-version-bodies.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import type {
  CollaborationEvent,
  RepositoryEventBus,
} from '../../../../../contracts/repository-public.api.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  VersionReader,
  VersionReceipt,
  VersionScope,
  VersionStore,
} from '../../../../../contracts/repository-persistence.api.ts'
import type { RepositoryProvider } from './repository-main.server.ts'

/** Transaction-backed source adapter for the bounded data-history slice. */
export function firestoreVersionControl(
  firestoreRepositories: RepositoryProvider,
  publisher: Pick<RepositoryEventBus<TransactionScope>, 'publish'>,
  db: Firestore,
  scope: VersionScope,
  requestId = '',
  bus?: RepositoryEventBus<TransactionScope>,
): VersionStore {
  const states = db.collection('repositoryVersionControls')
  const counter = db.collection('issueNumbers').doc(scope.repositoryId)
  const receipts = db.collection('repositoryVersionReceipts')
  const repositories = firestoreRepositories(db)
  const receiptRef = receipts.doc(stableTupleKey([scope.repositoryId, scope.subject, requestId]))

  const reader = (tx: Transaction) => versionReader(db, repositories, tx)
  return {
    read: (work) => runFirestoreTransaction(db, (tx) => work(reader(tx)), { readOnly: true }),
    write: async (work) => {
      const committed = await runFirestoreTransaction(db, async (tx, currentScope) => {
        const known = new Map<string, Set<string>>()
        let event: CollaborationEvent | undefined
        const result = await work({
          ...versionReader(db, repositories, tx, known),
          forkOwnerVersion: (id) => repositories.forkOwnerVersion(tx, id, scope.subject),
          lastWorkNumber: async () => {
            const row = await tx.get(counter)
            return row.exists ? row.get('last') : 0
          },
          receipt: async () => (await tx.get(receiptRef)).data() as VersionReceipt | undefined,
          save: async (plan) => {
            if (plan.newRepository) {
              const { repository, version } = plan.newRepository
              if (
                (repository.owner.kind === 'User'
                  ? repository.owner.id !== scope.subject
                  : !version.fork ||
                    plan.destinationVersion === undefined ||
                    (await repositories.forkOwnerVersion(
                      tx,
                      repository.owner.id,
                      scope.subject,
                    )) !== plan.destinationVersion) ||
                plan.states.some((state) => state.repositoryId === repository.id) ||
                version.branches[0]?.createdBy !== scope.subject
              )
                return false
              if (
                !(await repositories.createInTransaction(
                  tx,
                  plan.newRepository,
                  plan.destinationVersion,
                ))
              )
                return false
            }
            if (plan.metadata)
              tx.update(db.collection('repositories').doc(scope.repositoryId), {
                metadata: plan.metadata,
              })
            for (const state of plan.states) {
              const ref = states.doc(state.repositoryId)
              tx.set(ref, storeHistory(tx, ref, state, known.get(state.repositoryId)))
            }
            if (plan.allocatedNumber !== undefined)
              tx.set(counter, { last: plan.allocatedNumber, shared: true })
            tx.create(receiptRef, plan.receipt)
            if (plan.event) {
              const source = bus ?? publisher
              source.publish(currentScope, plan.event)
              event = plan.event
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

/** Read history in the active attempt without constructing a write store or receipt. */
export function scopedVersionReader(scope: TransactionScope, repositories: RepositoryProvider) {
  const { db, transaction } = firestoreTransaction(scope)
  return versionReader(db, repositories(db), transaction)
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
        features: scope.repository.features,
        ...(scope.repository.metadata ? { metadata: scope.repository.metadata } : {}),
        ownerGeneration: scope.repository.ownerGeneration,
        canRead: true,
        canWrite: scope.canWrite,
        collaborator: scope.collaborator,
        owner: scope.ownerAccess?.canManage === true,
        archived: scope.repository.archived === true,
      }
    },
    state: async (id) => {
      const hashes = new Set<string>()
      known?.set(id, hashes)
      return loadHistory(tx, states.doc(id), hashes)
    },
    forks: async (id, subject, mode = 'preview') => {
      const authorized = await repositories.visibleForks(tx, id, subject, mode === 'preview')
      const rows = []
      for (let offset = 0; offset < authorized.length; offset += 16) {
        const batch = authorized.slice(offset, offset + 16)
        rows.push(
          ...(await Promise.all(
            batch.map(async (row) => ({
              ...row,
              ...(mode === 'ranked' && {
                stars: (
                  await tx.get(
                    db
                      .collection('repositoryStars')
                      .where('repositoryId', '==', row.repositoryId)
                      .count(),
                  )
                ).data().count,
              }),
            })),
          )),
        )
      }
      return rows.sort(
        (a, b) => b.createdAt - a.createdAt || a.repositoryId.localeCompare(b.repositoryId),
      )
    },
  }
}
