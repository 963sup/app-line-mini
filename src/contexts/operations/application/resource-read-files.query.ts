import type { FileRevision } from '../contracts/resource-public.api.ts'
import type { ReadFiles } from '../ports/outbound/resource-read-files.out-port.ts'

/** Project only the authorized inventory summary, never the revision body or storage path. */
async function listInformation(source: Pick<ReadFiles, 'list'>) {
  const rows = await source.list()
  return rows
    ?.map(({ fileId, id, title, version }) => ({ fileId, id, title, version }))
    .sort((a, b) => a.title.localeCompare(b.title) || a.fileId.localeCompare(b.fileId))
}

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

/** Only accept the digest generated for a stored revision. */
export function resolveFileRevision(
  revisionId: string,
  lookup: () => Promise<FileRevision['file']>,
) {
  if (!/^[a-f0-9]{64}$/.test(revisionId)) return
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
