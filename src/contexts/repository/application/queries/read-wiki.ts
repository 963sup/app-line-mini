import type { WikiReader } from '../ports/out/read-wiki.ts'
export async function execute(reader: WikiReader, slug?: string, version?: number) {
  if (!slug) return { status: 'ok', pages: await reader.list() } as const
  const revision = await reader.revision(slug, version)
  return revision ? ({ status: 'ok', revision } as const) : ({ status: 'not-found' } as const)
}
