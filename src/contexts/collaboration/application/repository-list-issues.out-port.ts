import type { Issue } from '../domain/repository-issue-read-model.model.ts'

export type ListIssues = (repositoryId: string) => Promise<Array<Issue>>
