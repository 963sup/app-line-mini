import type { WikiReader } from '../ports/outbound/repository-read-wiki.out-port.ts'

export async function readWiki(reader: WikiReader, slug?: string, version?: number) {
  if (!slug) return { status: 'ok', pages: await reader.list() } as const
  const revision = await reader.revision(slug, version)
  return revision ? ({ status: 'ok', revision } as const) : ({ status: 'not-found' } as const)
}
