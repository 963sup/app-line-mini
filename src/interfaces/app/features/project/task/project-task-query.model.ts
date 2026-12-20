import { projectTaskListKey } from '../project-query-keys.model'
import { infiniteQueryOptions } from '@tanstack/react-query'
import { run } from '../../../../../contexts/collaboration/adapters/inbound/functions/project/task/task.functions'
import type { TaskRequest } from '../../../../../contexts/collaboration/contracts/project-task-task.contract'

/** A single paginated source read shared by the task tools and the bounded home preview. */
export function taskListOptions(scope: Pick<TaskRequest, 'subject' | 'ownerId' | 'repositoryId'>) {
  const key = [
    ...projectTaskListKey(scope.subject),
    scope.ownerId,
    scope.repositoryId ?? null,
  ] as const
  return infiniteQueryOptions({
    queryKey: key,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const result = await run({ data: { ...scope, action: 'list', cursor: pageParam }, signal })
      if (!('rows' in result)) throw result
      return result
    },
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  })
}
