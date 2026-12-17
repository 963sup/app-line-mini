import type { ReadFiles } from '../../ports/out/information/read-files.ts'

export async function readFiles(fileId: string | undefined, read: ReadFiles) {
  if (fileId === undefined) {
    const files = await read.list()
    return files ? ({ status: 'ok', files } as const) : ({ status: 'not-found' } as const)
  }
  const revisions = await read.history(fileId)
  return revisions.length
    ? ({ status: 'ok', revisions } as const)
    : ({ status: 'not-found' } as const)
}
