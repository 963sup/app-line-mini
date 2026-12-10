export type Locator = { ownerId: string; id: string }

type SummarySource = { ownerId: string; name: string; publicSummary: boolean }
type ReadSummarySource = (locator: Locator) => Promise<SummarySource | undefined>

export async function readPublicRepositorySummary(locator: Locator, read: ReadSummarySource) {
  const record = await read(locator)
  const { ownerId } = locator
  if (record?.ownerId !== ownerId || !record.publicSummary) return { status: 'not-found' } as const
  return { status: 'ok', container: { title: record.name } } as const
}
