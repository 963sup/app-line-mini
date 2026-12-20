import type { FileSummary } from '../../domain/resource-information-file.aggregate.ts'
import type { SourceVersion } from '../../domain/resource-information-reference.vo.ts'

/** Bound to the current viewer and repository. Undefined means inaccessible. */
export type FileInventory = {
  list: () => Promise<ReadonlyArray<Readonly<FileSummary>> | undefined>
}

/** Resolve only in the transaction authorizing the work and the source. */
export type ReadRevision = (assetId: string, revision: string) => Promise<SourceVersion | undefined>
