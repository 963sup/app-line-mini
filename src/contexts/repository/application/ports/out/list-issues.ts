import type { Issue } from '../../../contracts/index.ts'

export type Port = (repositoryId: string) => Promise<Issue[]>
