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

/** Decode and check the receipt representation before the caller schedules an immutable evidence write. */
export function decodeExpenseReceipt(receipt: { mediaType: string; data: string }) {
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
