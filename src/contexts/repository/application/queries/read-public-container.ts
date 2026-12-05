import type { Locator, ReadPublic } from '../ports/out/read-public-container.ts'
export async function execute(locator: Locator, read: ReadPublic) {
  const container = await read(locator)
  return container ? ({ status: 'ok', container } as const) : ({ status: 'not-found' } as const)
}
