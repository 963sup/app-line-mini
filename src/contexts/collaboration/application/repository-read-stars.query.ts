import type { StarReader } from '../ports/outbound/repository-read-stars.out-port.ts'

export async function readStars(repositoryId: string | undefined, reader: StarReader) {
  if (!repositoryId) return { status: 'ok', repositories: await reader.list() } as const
  const summary = await reader.summary(repositoryId)
  return summary ? ({ status: 'ok', summary } as const) : ({ status: 'not-found' } as const)
}
