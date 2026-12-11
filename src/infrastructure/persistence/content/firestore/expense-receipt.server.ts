import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'

/** A small receipt revision is immutable and committed with the draft reference. */
export function saveExpenseReceipt(
  db: Firestore,
  tx: Transaction,
  userId: string,
  fileId: string,
  file: { name: string; mediaType: string; bytes: Buffer },
) {
  const revisionId = createHash('sha256')
    .update(JSON.stringify(['expense receipt', userId, fileId, file.name, file.mediaType]))
    .update(file.bytes)
    .digest('hex')
  tx.set(db.collection('fileRevisions').doc(revisionId), { userId, fileId, ...file })
  return { fileId, revisionId, name: file.name }
}

export async function expenseReceiptExists(
  db: Firestore,
  tx: Transaction,
  userId: string,
  reference: { fileId: string; revisionId: string },
) {
  const record = await tx.get(db.collection('fileRevisions').doc(reference.revisionId))
  return record.get('userId') === userId && record.get('fileId') === reference.fileId
}
