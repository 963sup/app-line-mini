import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'
import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { documentIdPage } from '../../firestore/document-id-page.server.ts'
import { ownerGenerationPage } from '../../firestore/owner-generation-page.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  ProjectTask,
  ProjectTaskStore,
} from '../../../../contexts/project/contracts/persistence.ts'

export function projectTaskStore(
  db: Firestore,
  transaction: Transaction,
  scope: {
    ownerId: string
    repositoryId: string
    id: string
    ownerGeneration: number
    source?: { policyId: string; origin: 'message' | 'candidate'; id: string; version: number }
  },
): ProjectTaskStore {
  const key = stableTupleKey([scope.ownerId, scope.repositoryId, scope.id])
  const ref = db.collection('projectTasks').doc(key)
  return {
    async read() {
      const stored = (await transaction.get(ref)).data() as
        | { value: ProjectTask; ownerGeneration: number; source?: unknown }
        | undefined
      if (
        stored &&
        (stored.ownerGeneration !== scope.ownerGeneration || !!stored.source !== !!scope.source)
      )
        return null
      return stored?.value
    },
    save(value) {
      transaction.set(ref, { ...scope, value })
    },
  }
}

export async function listNativeTasks(
  db: Firestore,
  tx: Transaction,
  scope: { ownerId: string; repositoryId: string; ownerGeneration: number },
  cursor?: string,
) {
  const page = await ownerGenerationPage(tx, db.collection('projectTasks'), scope, cursor)
  return {
    records: page.records.flatMap((row) =>
      row.value && !row.source ? [row.value as ProjectTask] : [],
    ),
    nextCursor: page.nextCursor,
  }
}

/** Retains deleted IDs so a delayed create cannot restore a deleted task. */
export function userTaskStore(
  db: Firestore,
  tx: Transaction,
  ownerId: string,
  id: string,
): ProjectTaskStore {
  const key = stableTupleKey([ownerId, id])
  const reference = db.collection('projectTasks').doc(key)
  return {
    async read() {
      return (await tx.get(reference)).data()?.value as ProjectTask | undefined
    },
    save(task) {
      tx.set(reference, { userId: ownerId, value: task })
    },
  }
}

export async function listUserTasks(
  db: Firestore,
  tx: Transaction,
  ownerId: string,
  cursor?: string,
) {
  const base = db.collection('projectTasks').where('userId', '==', ownerId)
  const page = await documentIdPage(tx, base, cursor)
  return {
    records: page.documents
      .map((doc) => doc.data().value as ProjectTask)
      .filter((task) => task.deletedAt === undefined && !task.movedTo),
    nextCursor: page.nextCursor,
  }
}

/** Bind legacy and handover operations to the caller's single native transaction attempt. */
export function directTaskOperations(scope: TransactionScope) {
  const { db, transaction } = firestoreTransaction(scope)
  return {
    personalList: (ownerId: string, cursor?: string) =>
      listUserTasks(db, transaction, ownerId, cursor),
    repositoryList: (target: Parameters<typeof listNativeTasks>[2], cursor?: string) =>
      listNativeTasks(db, transaction, target, cursor),
    personalStore: (ownerId: string, id: string) => userTaskStore(db, transaction, ownerId, id),
    repositoryStore: (target: Parameters<typeof projectTaskStore>[2]) =>
      projectTaskStore(db, transaction, target),
  }
}
