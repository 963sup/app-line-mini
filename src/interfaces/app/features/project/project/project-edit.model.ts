import { useMutation, useQueryClient } from '@tanstack/react-query'
import { refreshFamilies } from '../../../query/query-refresh.model'
import { projectKeys } from '../project-query-keys.model'
import type { ProjectScope } from '../project-query-keys.model'

/** Draft, field and view edits close their controls only after a confirmed write
 * and a refresh of the original viewer's list and detail projections.
 */
export function useProjectEdit<T extends { projectId: string }>(
  scope: ProjectScope,
  write: (request: { data: T & { subject: string } }) => Promise<{ status: string }>,
  afterRefresh?: (command: T) => void,
) {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: async (command: T) => {
      const result = await write({ data: { ...command, subject: scope.subject } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: async (_, command) => {
      await refreshFamilies(cache, [projectKeys.list(scope.subject, scope.ownerId)])
      afterRefresh?.(command)
    },
  })
}
