import { compareByTitle } from '../../../domain/discovery/title.ts'
import type { ResourceLists } from '../../ports/out/resource/lists.ts'

const previewLimit = 12

export async function browseResources(subject: string, ownerId: string, sources: ResourceLists) {
  const [repositories, projects] = await Promise.all([
    sources.repositories(ownerId, subject),
    sources.projects(ownerId, subject),
  ])
  return {
    status: 'ok',
    repositories: repositories
      .map(({ id, name }) => ({ kind: 'repository' as const, id, ownerId, title: name }))
      .sort(compareByTitle)
      .slice(0, previewLimit),
    projects: projects
      .map((project) => ({ ...project, kind: 'project' as const }))
      .sort(compareByTitle)
      .slice(0, previewLimit),
  } as const
}
