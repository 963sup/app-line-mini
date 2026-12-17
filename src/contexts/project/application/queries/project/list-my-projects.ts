import type { ListOwnedProjects } from '../../ports/out/project/list-my-projects.ts'

export async function listMyProjects(subject: string, list: ListOwnedProjects) {
  return { status: 'ok' as const, projects: await list(subject) }
}
