import type { Firestore, Transaction } from 'firebase-admin/firestore'

export function projectRepositoryLinks(db: Firestore) {
  return db.collection('projectRepositoryLinks')
}

export async function prepareRepositoryUnlink(
  db: Firestore,
  transaction: Transaction,
  repositoryId: string,
) {
  const links = await transaction.get(
    projectRepositoryLinks(db).where('repositoryId', '==', repositoryId),
  )
  return () => {
    for (const link of links.docs) transaction.delete(link.ref)
  }
}
