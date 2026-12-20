import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreRepositoryScope } from '../../repository/access.server.ts'
import { publishRepositoryFile } from '../../../../contexts/operations/contracts/resource-application.api.ts'
import { firestoreFiles } from '../../../dependencies/content/firestore/files.server.ts'
import {
  discardObject,
  stageRepositoryFile,
} from '../../../../infrastructure/integrations/firebase-admin/storage/objects.server.ts'
import type { parseWriteFileInput } from '../../../../contexts/operations/contracts/resource-write-file-input.schema.ts'

/** Resolve the source scope and inject staging, transactional publication and cleanup. */
export async function writeFileForActor(
  { subject }: Principal,
  command: ReturnType<typeof parseWriteFileInput>,
) {
  const db = adminFirestore()
  const { repositoryId, file, ...intent } = command
  return publishRepositoryFile(intent, {
    access: () => firestoreRepositoryScope(subject, repositoryId),
    stage: () => stageRepositoryFile(repositoryId, file),
    writer: ({ ownerId, ownerGeneration, ownerVersion }) =>
      firestoreFiles(db).writer({ repositoryId, subject, ownerId, ownerGeneration, ownerVersion }),
    discard: discardObject,
  })
}
