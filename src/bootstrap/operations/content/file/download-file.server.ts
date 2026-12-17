import { adminFirestore } from '../../../../infrastructure/index.server.ts'
import {
  StorageHttpError,
  readObject,
} from '../../../../infrastructure/integrations/firebase-admin/storage/objects.server.ts'
import { firestoreFiles } from '../../../dependencies/content/firestore/files.server.ts'

type Locator = { repositoryId: string; fileId: string; revisionId: string }

/** Never accept a storage path from the caller. Keep legacy non-digest revision IDs valid. */
export function resolveStoredFile(subject: string, { repositoryId, fileId, revisionId }: Locator) {
  if (!revisionId || revisionId.includes('/') || revisionId === '.' || revisionId === '..') return
  return firestoreFiles(adminFirestore()).storedFile(repositoryId, subject, fileId, revisionId)
}

export async function readStoredFile(subject: string, locator: Locator, signal?: AbortSignal) {
  const file = await resolveStoredFile(subject, locator)
  if (!file) return
  try {
    const response = await readObject(file.path, signal)
    return { name: file.name, body: response.body }
  } catch (error) {
    if (error instanceof StorageHttpError && error.status === 404) return
    throw error
  }
}
