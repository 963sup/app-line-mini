export type Locator = { ownerId: string; id: string }
export type ReadPublic = (locator: Locator) => Promise<{ title: string } | undefined>
