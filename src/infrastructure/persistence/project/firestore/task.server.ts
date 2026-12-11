import { ownerGenerationPage } from '../../firestore/owner-generation-page.server.ts'
import { createHash } from 'node:crypto'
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
  const key = createHash('sha256')
    .update(JSON.stringify([scope.ownerId, scope.repositoryId, scope.id]))
    .digest('hex')
  const ref = db.collection('projectTasks').doc(key)
  return {
    async read() {
      const stored = (await transaction.get(ref)).data() as
        { value: ProjectTask; ownerGeneration: number; source?: unknown } | undefined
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
