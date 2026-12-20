import { createHash } from 'node:crypto'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'

/** A small receipt revision is immutable and committed with the draft reference. */
export function prepareExpenseReceipt(
  scope: TransactionScope,
  userId: string,
  fileId: string,
  receipt: { name: string; mediaType: string; data: string },
) {
  const bytes = decodeExpenseReceipt(receipt)
  if (!bytes) return
  const file = { name: receipt.name, mediaType: receipt.mediaType, bytes }
  const revisionId = createHash('sha256')
    .update(JSON.stringify(['expense receipt', userId, fileId, file.name, file.mediaType]))
    .update(file.bytes)
    .digest('hex')
  return () => {
    const { db, transaction } = firestoreTransaction(scope)
    transaction.set(db.collection('fileRevisions').doc(revisionId), { userId, fileId, ...file })
    return { fileId, revisionId, name: file.name }
  }
}

export async function expenseReceiptExists(
  scope: TransactionScope,
  userId: string,
  reference: { fileId: string; revisionId: string },
) {
  const { db, transaction } = firestoreTransaction(scope)
  const record = await transaction.get(db.collection('fileRevisions').doc(reference.revisionId))
  return record.get('userId') === userId && record.get('fileId') === reference.fileId
}

/** Decode and check the receipt representation before the caller schedules an immutable evidence write. */
function decodeExpenseReceipt(receipt: { mediaType: string; data: string }) {
  const bytes = Buffer.from(receipt.data, 'base64')
  if (bytes.length > 262_144 || bytes.toString('base64') !== receipt.data) return
  const signature = (
    {
      'image/png': '89504e470d0a1a0a',
      'image/jpeg': 'ffd8ff',
      'application/pdf': '255044462d',
    } as Record<string, string>
  )[receipt.mediaType]
  if (signature && bytes.toString('hex', 0, signature.length / 2) === signature) return bytes
}
