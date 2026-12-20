import type { FileSummary } from '../domain/resource-information-file.aggregate.ts'
import type { FileInventory } from '../ports/outbound/resource-information-source.out-port.ts'

export async function listInformation(
  source: FileInventory,
): Promise<Array<Readonly<FileSummary>> | undefined> {
  const rows = await source.list()
  return rows
    ?.map(({ fileId, id, title, version }) => ({ fileId, id, title, version }))
    .sort((a, b) => a.title.localeCompare(b.title) || a.fileId.localeCompare(b.fileId))
}
