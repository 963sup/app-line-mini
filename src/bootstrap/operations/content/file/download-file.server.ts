import {
  downloadRevision,
  resolveFileRevision,
} from '../../../../contexts/operations/resource/contracts/application.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { downloadStoredFile } from '../../../../infrastructure/integrations/firebase-admin/storage/objects.server.ts'
import { firestoreFiles } from '../../../dependencies/content/firestore/files.server.ts'

type Locator = { repositoryId: string; fileId: string; revisionId: string }

/** Never accept a storage path from the caller. Keep legacy non-digest revision IDs valid. */
export function resolveStoredFile(subject: string, { repositoryId, fileId, revisionId }: Locator) {
  return resolveFileRevision(revisionId, () =>
    firestoreFiles(adminFirestore()).storedFile(repositoryId, subject, fileId, revisionId),
  )
}

export async function readStoredFile(subject: string, locator: Locator, signal?: AbortSignal) {
  return downloadRevision(
    () => resolveStoredFile(subject, locator),
    (path) => downloadStoredFile(path, signal),
  )
}
