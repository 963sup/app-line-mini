import type { FileRevision, FileSummary } from '../../../../domain/file/file.ts'

export type ReadFiles = {
  list: () => Promise<FileSummary[]>
  history: (fileId: string) => Promise<FileRevision[]>
}
