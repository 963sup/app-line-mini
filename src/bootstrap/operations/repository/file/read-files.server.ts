import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreRepositoryScope } from '../access.server.ts'
import { firestoreFiles } from '../../../dependencies/repository/firestore/files.server.ts'
import { readFiles } from '../../../../contexts/repository/contracts/application.ts'

export async function readFilesForActor(
  actor: { subject: string },
  query: { repositoryId: string; subject: string; fileId?: string },
) {
  if (actor.subject !== query.subject) return { status: 'forbidden' } as const
  const db = adminFirestore()
  if (!(await firestoreRepositoryScope(actor.subject, query.repositoryId)))
    return { status: 'not-found' } as const
  return readFiles(query.fileId, firestoreFiles(db).reader(query.repositoryId, actor.subject))
}
