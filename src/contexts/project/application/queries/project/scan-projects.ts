import type { DirectoryScan, ResourcePageInput } from '../../../../account/contracts/index.ts'

type Sources = {
  projects: (
    ownerId: string,
    subject: string,
    page: { after?: string; limit: number },
  ) => Promise<Array<{ id: string; title: string; number: number }>>
}
export async function scanProjects(
  input: ResourcePageInput,
  progress: DirectoryScan,
  sources: Sources,
) {
  const { subject, kind } = input
  if (kind !== 'project') throw new Error('Unexpected resource kind')
  const { size, items } = progress
  const { owner } = progress.position
  const limit = size - items.length
  const projects = await sources.projects(owner, subject, {
    after: progress.position.after,
    limit: limit + 1,
  })
  for (const { id, title, number } of projects.slice(0, limit)) {
    items.push({ kind, id, title, number, ownerId: owner })
    progress.position = { owner, after: id }
  }
  return projects.length > limit
}
