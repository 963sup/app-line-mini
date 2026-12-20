import { activeTask } from '../../../../../contracts/project-persistence.api.ts'
import type { ToolLocation } from '../../../../../../../infrastructure/persistence/firestore/firestore-repository-record.server.ts'
import {
  matchesNativeKey,
  readToolValue,
} from '../../../../../../../infrastructure/persistence/firestore/firestore-repository-record.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { documentIdPage } from '../../../../../../../infrastructure/persistence/firestore/firestore-document-id-page.server.ts'
import { ownerGenerationPage } from '../../../../../../../infrastructure/persistence/firestore/firestore-owner-generation-page.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  ProjectTask,
  ProjectTaskStore,
} from '../../../../../contracts/project-persistence.api.ts'

function projectTaskStore(
  db: Firestore,
  transaction: Transaction,
  scope: ToolLocation,
): ProjectTaskStore {
  const key = stableTupleKey([scope.ownerId, scope.repositoryId, scope.id])
  const ref = db.collection('projectTasks').doc(key)
  return {
    async read() {
      return readToolValue<ProjectTask>((await transaction.get(ref)).data(), scope)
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
  const page = await ownerGenerationPage(
    tx,
    db.collection('projectTasks'),
    scope,
    cursor,
    (doc) => doc,
  )
  return {
    records: page.records.flatMap((doc) => {
      if (!matchesNativeKey(doc, scope)) return []
      const value = readToolValue<ProjectTask>(doc.data(), { ...scope, id: doc.get('id') })
      return value ? [value] : []
    }),
    nextCursor: page.nextCursor,
  }
}

/** Retains deleted IDs so a delayed create cannot restore a deleted task. */
function userTaskStore(
  db: Firestore,
  tx: Transaction,
  ownerId: string,
  id: string,
): ProjectTaskStore {
  const key = stableTupleKey([ownerId, id])
  const reference = db.collection('projectTasks').doc(key)
  return {
    async read() {
      const stored = (await tx.get(reference)).data()
      if (!stored) return
      if (stored.userId !== ownerId || stored.value?.id !== id) return null
      return stored.value as ProjectTask
    },
    save(task) {
      tx.set(reference, { userId: ownerId, value: task })
    },
  }
}

async function listUserTasks(db: Firestore, tx: Transaction, ownerId: string, cursor?: string) {
  const base = db.collection('projectTasks').where('userId', '==', ownerId)
  const page = await documentIdPage(tx, base, cursor)
  return {
    records: page.documents.map((doc) => doc.data().value as ProjectTask).filter(activeTask),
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
