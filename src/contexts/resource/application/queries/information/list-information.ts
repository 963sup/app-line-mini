import type { FileSummary } from '../../../domain/information/file.ts'
import type { FileInventory } from '../../ports/out/information/information-source.ts'

export async function listInformation(
  source: FileInventory,
): Promise<Array<Readonly<FileSummary>> | undefined> {
  const rows = await source.list()
  return rows
    ?.map(({ fileId, id, title, version }) => ({ fileId, id, title, version }))
    .sort((a, b) => a.title.localeCompare(b.title) || a.fileId.localeCompare(b.fileId))
}
