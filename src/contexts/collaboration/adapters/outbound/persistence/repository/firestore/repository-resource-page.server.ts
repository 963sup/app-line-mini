import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import { FieldPath } from 'firebase-admin/firestore'
import type { Firestore } from 'firebase-admin/firestore'
import type { RepositoryProvider } from './repository-main.server.ts'

type ContentPage = {
  kind: 'issue' | 'discussion'
  subject: string
  ownerId: string
  repositoryId: string
  assigned: boolean
  after?: string
  limit: number
}

/** Reads only the requested source slice, using the same transaction for current read rights. */
export function firestoreRepositoryContentPage(
  firestoreRepositories: RepositoryProvider,
  db: Firestore,
  input: ContentPage,
) {
  return runFirestoreTransaction(
    db,
    async (transaction) => {
      const { kind, subject, ownerId, repositoryId, assigned, after, limit } = input
      const access = await firestoreRepositories(db).readableScope(
        transaction,
        repositoryId,
        subject,
      )
      if (access?.repository.ownerId !== ownerId) return []
      const collection = kind === 'issue' ? db.collection('issues') : db.collection('discussions')
      const source = collection.where('repositoryId', '==', repositoryId)
      const matched =
        kind === 'issue' && assigned ? source.where('assigneeId', '==', subject) : source
      const ordered = matched
        .orderBy(FieldPath.documentId())
        .select(
          'number',
          'title',
          kind === 'issue' ? 'closeReason' : 'closed',
          'announcementWithdrawnAt',
        )
        .limit(limit)
      const rows = await transaction.get(after === undefined ? ordered : ordered.startAfter(after))
      return rows.docs.map((doc) =>
        kind === 'discussion' && doc.get('announcementWithdrawnAt') !== undefined
          ? { id: doc.id, number: 0, title: '', closed: true, withdrawn: true as const }
          : {
              id: doc.id,
              number: doc.get('number') as number,
              title: doc.get('title') as string,
              closed:
                kind === 'issue' ? doc.get('closeReason') != null : doc.get('closed') === true,
            },
      )
    },
    { readOnly: true },
  )
}
