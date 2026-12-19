export type Locator = { ownerId: string; number: string }

type SummarySource = { title: string; visibility?: { visible: boolean } }
type ReadSummarySource = (locator: Locator) => Promise<SummarySource | undefined>

export async function readPublicProjectSummary(locator: Locator, read: ReadSummarySource) {
  const record = await read(locator)

  if (record?.visibility?.visible !== true) return { status: 'not-found' } as const
  return { status: 'ok', container: { title: record.title } } as const
}
