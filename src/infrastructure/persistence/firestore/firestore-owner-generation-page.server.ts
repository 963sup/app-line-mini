import { documentIdPage } from './firestore-document-id-page.server.ts'
import type {
  CollectionReference,
  QueryDocumentSnapshot,
  Transaction,
} from 'firebase-admin/firestore'

/** Bounded scan over one currently authorized repository ownership generation. */
export async function ownerGenerationPage<TRecord = FirebaseFirestore.DocumentData>(
  tx: Transaction,
  collection: CollectionReference,
  scope: { ownerId: string; repositoryId: string; ownerGeneration: number },
  cursor?: string,
  read: (doc: QueryDocumentSnapshot) => TRecord = (doc) => doc.data() as TRecord,
) {
  const base = collection
    .where('repositoryId', '==', scope.repositoryId)
    .where('ownerId', '==', scope.ownerId)
    .where('ownerGeneration', '==', scope.ownerGeneration)
  const page = await documentIdPage(tx, base, cursor)
  return { records: page.documents.map(read), nextCursor: page.nextCursor }
}
