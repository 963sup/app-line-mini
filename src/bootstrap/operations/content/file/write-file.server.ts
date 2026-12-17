import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/index.server.ts'
import { firestoreRepositoryScope } from '../../repository/access.server.ts'
import {
  publishFileRevision,
  writeFile,
} from '../../../../contexts/resource/contracts/application.ts'
import { firestoreFiles } from '../../../dependencies/content/firestore/files.server.ts'
import {
  discardObject,
  stageRepositoryFile,
} from '../../../../infrastructure/integrations/firebase-admin/storage/objects.server.ts'
import type { parseWriteFileInput } from '../../../../contexts/resource/contracts/operations/file/write-file.input.ts'

/** Resolve the source scope and inject staging, transactional publication and cleanup. */
export async function writeFileForActor(
  { subject }: Principal,
  command: ReturnType<typeof parseWriteFileInput>,
) {
  const db = adminFirestore()
  const access = await firestoreRepositoryScope(subject, command.repositoryId)
  if (!access) return { status: 'not-found' } as const
  if (!access.canManage) return { status: 'forbidden' } as const
  const result = await publishFileRevision(
    () => stageRepositoryFile(command.repositoryId, command.file),
    (file) =>
      writeFile(
        { ...command, file },
        access.canManage,
        firestoreFiles(db).writer({
          repositoryId: command.repositoryId,
          subject,
          ownerId: access.ownerId,
          ownerVersion: access.ownerVersion,
          ownerGeneration: access.ownerGeneration,
        }),
      ),
    discardObject,
  )
  if (!result) return { status: 'conflict' } as const
  if (result.status !== 'ok') return result
  const { fileId, revisionId, version } = result
  return { status: 'ok', fileId, revisionId, version } as const
}
