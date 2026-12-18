import type { Issue } from '../../../../domain/issue/read-model.ts'

export type ListIssues = (repositoryId: string) => Promise<Array<Issue>>
