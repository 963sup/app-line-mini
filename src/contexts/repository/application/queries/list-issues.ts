import type { Port } from '../ports/out/list-issues.ts'

export async function execute(repositoryId: string, canManage: boolean, list: Port) {
  return { status: 'ok', canManage, issues: await list(repositoryId) }
}
