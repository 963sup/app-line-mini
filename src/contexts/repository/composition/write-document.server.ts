import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreRepositoryScope } from './access.server.ts'
import { execute } from '../application/commands/write-document.ts'
import { firestoreDocuments } from '../adapters/out/firestore-documents.server.ts'
import type { DocumentWrite } from '../domain/document/document.ts'

export async function perform(
  { subject }: { subject: string },
  command: DocumentWrite & { repositoryId: string },
) {
  const db = identityFirestore()
  const access = await firestoreRepositoryScope(subject, command.repositoryId)
  if (!access) return { status: 'not-found' } as const
  return execute(
    command,
    access.canManage,
    firestoreDocuments(db).writer({
      repositoryId: command.repositoryId,
      subject,
      ownerId: access.ownerId,
      ownerVersion: access.ownerVersion,
    }),
  )
}
