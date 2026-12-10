import type { ReadFiles } from '../../ports/out/file/read-files.ts'

export async function readFiles(fileId: string | undefined, read: ReadFiles) {
  if (fileId === undefined) return { status: 'ok', files: await read.list() } as const
  const revisions = await read.history(fileId)
  return revisions.length
    ? ({ status: 'ok', revisions } as const)
    : ({ status: 'not-found' } as const)
}
