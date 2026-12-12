import { readObject } from '../../../../infrastructure/integrations/firebase/server/storage/objects.server.ts'
import { readFilesForActor } from './read-files.server.ts'

export async function readStoredFile(
  subject: string,
  {
    repositoryId,
    fileId,
    revisionId,
  }: { repositoryId: string; fileId: string; revisionId: string },
  signal?: AbortSignal,
) {
  const result = await readFilesForActor({ subject }, { subject, repositoryId, fileId })
  const file =
    result.status === 'ok' && result.revisions?.find((row) => row.id === revisionId)?.file
  if (!file) return
  const response = await readObject(file.path, signal)
  return { name: file.name, body: response.body }
}
