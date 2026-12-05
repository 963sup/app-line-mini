import { queryOptions } from '@tanstack/react-query'
import { run as readProjects } from '../adapters/in/list-my-projects.functions'
import { submitCreateProject } from '../adapters/in/create-project.functions'
import { run as submitProjectItem } from '../adapters/in/manage-issue-items.functions'
import { projectKeys } from './query-keys'

export function projectListOptions(subject: string, ownerId: string) {
  return queryOptions({
    queryKey: projectKeys.list(subject, ownerId),
    queryFn: async ({ signal }) => {
      const data =
        ownerId === subject
          ? { expectedSubject: subject }
          : { organizationId: ownerId, expectedSubject: subject }
      const result = await readProjects({ data, signal })
      if (result.status !== 'ok') throw new Error(result.status)
      if (!('projects' in result)) throw new Error('Missing projects in list-my-projects response')
      return {
        projects: result.projects,
        canCreate: 'canCreate' in result ? result.canCreate : undefined,
      }
    },
  })
}

export async function changeProjectItem(
  command:
    | { action: 'add'; projectId: string; issueId: string }
    | { action: 'remove'; projectId: string; itemId: string },
) {
  const result = await submitProjectItem({ data: command })
  if (result.status !== 'ok') throw new Error(result.status)
}

export async function createProject(
  ownerId: string,
  subject: string,
  fields: { title: string; requestId: string },
) {
  const organizationId = ownerId === subject ? undefined : ownerId
  return submitCreateProject({
    data:
      organizationId === undefined
        ? { ...fields, subject }
        : { ...fields, subject, organizationId },
  })
}
