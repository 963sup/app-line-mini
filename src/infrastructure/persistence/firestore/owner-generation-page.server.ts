import { documentIdPage } from './document-id-page.server.ts'
import {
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
  const page = await documentIdPage(tx, base, cursor)
  return { records: page.documents.map(read), nextCursor: page.nextCursor }
}
