export type Locator = { ownerId: string; number: string }
export type ReadPublic = (locator: Locator) => Promise<{ title: string } | undefined>
