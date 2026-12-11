import {
  FieldPath,
  type CollectionReference,
  type QueryDocumentSnapshot,
  type Transaction,
} from 'firebase-admin/firestore'

/** Bounded scan over one currently authorized repository ownership generation. */
export async function ownerGenerationPage<Record = FirebaseFirestore.DocumentData>(
  tx: Transaction,
  collection: CollectionReference,
  scope: { ownerId: string; repositoryId: string; ownerGeneration: number },
  cursor?: string,
  read: (doc: QueryDocumentSnapshot) => Record = (doc) => doc.data() as Record,
) {
  const base = collection
    .where('repositoryId', '==', scope.repositoryId)
    .where('ownerId', '==', scope.ownerId)
    .where('ownerGeneration', '==', scope.ownerGeneration)
    .orderBy(FieldPath.documentId())
  const page = await tx.get((cursor ? base.startAfter(cursor) : base).limit(26))
  const records = page.docs.slice(0, 25)
  return {
    records: records.map(read),
    nextCursor: page.size > 25 ? records.at(-1)!.id : null,
  }
}
