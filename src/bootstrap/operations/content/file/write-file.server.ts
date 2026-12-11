import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreRepositoryScope } from '../../repository/access.server.ts'
import { writeFile } from '../../../../contexts/content/contracts/application.ts'
import { firestoreFiles } from '../../../dependencies/content/firestore/files.server.ts'
import { createHash, randomUUID } from 'node:crypto'
import {
  saveObject,
  discardObject,
} from '../../../../infrastructure/integrations/firebase/server/storage/objects.server.ts'
import type { parseWriteFileInput } from '../../../../contexts/content/contracts/operations/file/write-file.input.ts'

export async function writeFileForActor(
  { subject }: Principal,
  command: ReturnType<typeof parseWriteFileInput>,
) {
  const db = adminFirestore()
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
  const result = await writeFile(
    { ...command, file },
    access.canManage,
    firestoreFiles(db).writer({
      repositoryId: command.repositoryId,
      subject,
      ownerId: access.ownerId,
      ownerVersion: access.ownerVersion,
    }),
  )
  if (result.status !== 'ok' || result.path !== path) await discardObject(path)
  if (result.status !== 'ok') return result
  const { fileId, revisionId, version } = result
  return { status: 'ok', fileId, revisionId, version } as const
}
