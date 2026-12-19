import type { FileRevision } from '../../../contracts/index.ts'
import { listInformation } from './list-information.ts'
import type { ReadFiles } from '../../ports/out/information/read-files.ts'

export async function readFiles(fileId: string | undefined, read: ReadFiles) {
  if (fileId === undefined) {
    const files = await listInformation(read)
    return files ? ({ status: 'ok', files } as const) : ({ status: 'not-found' } as const)
  }
  const revisions = await read.history(fileId)
  return revisions.length
    ? ({ status: 'ok', revisions } as const)
    : ({ status: 'not-found' } as const)
}

/** Reject path segments while retaining legacy non-digest revision IDs. */
export function resolveFileRevision(
  revisionId: string,
  lookup: () => Promise<FileRevision['file']>,
) {
  if (!revisionId || revisionId.includes('/') || revisionId === '.' || revisionId === '..') return
  return lookup()
}

/** Use only the authorized revision's storage path. Never expose the path in a download. */
export async function downloadRevision<TBody>(
  lookup: () => ReturnType<typeof resolveFileRevision>,
  read: (path: string) => Promise<{ body: TBody } | undefined>,
) {
  const file = await lookup()
  if (!file) return
  const content = await read(file.path)
  if (content) return { name: file.name, body: content.body }
}
