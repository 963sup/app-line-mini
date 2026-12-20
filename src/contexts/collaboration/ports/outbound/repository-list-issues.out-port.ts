import type { Issue } from '../../domain/repository-issue-detail.entity.ts'

export type ListIssues = (repositoryId: string) => Promise<Array<Issue>>
