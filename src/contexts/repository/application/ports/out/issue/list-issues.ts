import type { Issue } from '../../../../contracts/index.ts'

export type ListIssues = (repositoryId: string) => Promise<Array<Issue>>
