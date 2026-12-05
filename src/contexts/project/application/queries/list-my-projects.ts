import type { ListOwnedProjects } from '../ports/out/list-my-projects.ts'

export async function execute(subject: string, list: ListOwnedProjects) {
  return { status: 'ok', projects: await list(subject) }
}
