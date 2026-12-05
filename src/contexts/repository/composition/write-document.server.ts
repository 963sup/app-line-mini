import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreRepositoryScope } from './access.server.ts'
import { execute } from '../application/commands/write-document.ts'
import { firestoreDocuments } from '../adapters/out/firestore-documents.server.ts'
import { createHash, randomUUID } from 'node:crypto'
import { saveObject, discardObject } from '../../../integrations/firebase/storage/objects.server.ts'
import type { parse } from '../adapters/in/write-document.input.ts'

export async function perform({ subject }: { subject: string }, command: ReturnType<typeof parse>) {
  const db = identityFirestore()
  const access = await firestoreRepositoryScope(subject, command.repositoryId)
  if (!access) return { status: 'not-found' } as const
  if (!access.canManage) return { status: 'forbidden' } as const
  const path = 'repositories/' + command.repositoryId + '/revisions/' + randomUUID()
  const file = {
    path,
    name: command.file.name,
    size: command.file.size,
    sha256: createHash('sha256')
      .update(Buffer.from(await command.file.arrayBuffer()))
      .digest('hex'),
  }
  await saveObject(path, command.file)
  const result = await execute(
    { ...command, file },
    access.canManage,
    firestoreDocuments(db).writer({
      repositoryId: command.repositoryId,
      subject,
      ownerId: access.ownerId,
      ownerVersion: access.ownerVersion,
    }),
  )
  if (result.status !== 'ok' || result.path !== path) await discardObject(path)
  if (result.status !== 'ok') return result
  const { documentId, revisionId, version } = result
  return { status: 'ok', documentId, revisionId, version } as const
}
