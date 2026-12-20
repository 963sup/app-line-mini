import { queryOptions, useQuery } from '@tanstack/react-query'
import { run as readProjects } from '../../../../../contexts/collaboration/adapters/inbound/functions/project/project/list-my-projects.functions'
import type { ProjectListSelection } from '../../../../../contexts/collaboration/contracts/project-client.api.ts'
import { projectKeys } from '../project-query-keys.model'

export function projectListOptions(
  subject: string,
  ownerId: string,
  selection?: ProjectListSelection,
) {
  return queryOptions({
    queryKey: projectKeys.list(subject, ownerId, selection),
    refetchOnMount: selection?.graph ? 'always' : true,
    queryFn: async ({ signal, queryKey: [, viewer, owner, projection] }) => {
      const result = await readProjects({
        data: {
          ...projection,
          expectedSubject: viewer,
          ...(owner !== viewer && { organizationId: owner }),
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

export function useProjectList(...args: Parameters<typeof projectListOptions>) {
  return useQuery(projectListOptions(...args))
}
