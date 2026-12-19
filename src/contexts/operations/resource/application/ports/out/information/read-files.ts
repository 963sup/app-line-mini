import type { FileRevision, FileSummary } from '../../../../contracts/index.ts'

export type ReadFiles = {
  /** An undefined result means the repository was inaccessible in the list snapshot. */
  list: () => Promise<Array<FileSummary> | undefined>
  history: (fileId: string) => Promise<Array<FileRevision>>
}
