import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { markChange } from './mark-change.server.ts'

export function markCollaborationChange(
  db: Firestore,
  transaction: Transaction,
  repositoryId: string,
) {
  markChange(db, transaction, repositoryId, 'collaboration')
}
