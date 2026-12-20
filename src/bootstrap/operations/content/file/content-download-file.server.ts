import {
  downloadRevision,
  resolveFileRevision,
} from '../../../../contexts/operations/contracts/resource-application.api.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { downloadStoredFile } from '../../../../infrastructure/integrations/firebase-admin/storage/firebase-admin-objects.server.ts'
import { firestoreFiles } from '../../../dependencies/content/firestore/content-files.server.ts'

type Locator = { repositoryId: string; fileId: string; revisionId: string }

/** Never accept a storage path from the caller. */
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
