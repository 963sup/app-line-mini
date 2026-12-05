import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreRepositoryScope } from './access.server.ts'
import { firestoreDocuments } from '../adapters/out/firestore-documents.server.ts'
import { execute } from '../application/queries/read-documents.ts'

export async function perform(
  actor: { subject: string },
  query: { repositoryId: string; subject: string; documentId?: string },
) {
  if (actor.subject !== query.subject) return { status: 'forbidden' } as const
  const db = identityFirestore()
  if (!(await firestoreRepositoryScope(actor.subject, query.repositoryId)))
    return { status: 'not-found' } as const
  return execute(query.documentId, firestoreDocuments(db).reader(query.repositoryId, actor.subject))
}
