import type { FileRevision, FileSummary } from '../../contracts/resource-public.api.ts'

export type ReadFiles = {
  /** An undefined result means the repository was inaccessible in the list snapshot. */
  list: () => Promise<Array<FileSummary> | undefined>
  history: (fileId: string) => Promise<Array<FileRevision>>
}
