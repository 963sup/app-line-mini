import { queryOptions, useQuery } from '@tanstack/react-query'
import { run as readProjects } from '../../../../routes/functions/project/project/list-my-projects.functions'
import { submitCreateProject } from '../../../../routes/functions/project/project/create-project.functions'
import { run as submitProjectItem } from '../../../../routes/functions/project/project-item/manage-issue-items.functions'
import { projectKeys } from '../query-keys'

export function projectListOptions(
  subject: string,
  ownerId: string,
  selection?: { projectNumber: number } | { summaryOnly: true },
) {
  return queryOptions({
    queryKey:
      selection === undefined
        ? projectKeys.list(subject, ownerId)
        : [...projectKeys.list(subject, ownerId), selection],
    queryFn: async ({ signal }) => {
      const result = await readProjects({
        data: {
          expectedSubject: subject,
          ...(ownerId !== subject && { organizationId: ownerId }),
          ...selection,
        },
        signal,
      })
      if (result.status !== 'ok') throw result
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
  if (result.status !== 'ok') throw result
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

export function useProjectList(...args: Parameters<typeof projectListOptions>) {
  return useQuery(projectListOptions(...args))
}
