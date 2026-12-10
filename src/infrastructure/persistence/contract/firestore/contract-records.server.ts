import type { Firestore, Transaction } from 'firebase-admin/firestore'

export function contractRecords(db: Firestore) {
  return db.collection('contracts')
}

export async function hasContractsForRepository(
  db: Firestore,
  transaction: Transaction,
  repositoryId: string,
) {
  return !(
    await transaction.get(contractRecords(db).where('repositoryId', '==', repositoryId).limit(1))
  ).empty
}
