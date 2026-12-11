import type { ListIssues } from '../../ports/out/issue/list-issues.ts'

export async function listIssues(repositoryId: string, canManage: boolean, list: ListIssues) {
  return { status: 'ok', canManage, issues: await list(repositoryId) } as const
}
