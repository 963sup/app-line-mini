import { useRepository } from '../repository-use-repository.model'
import { run } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/browse/browse-resources.functions'
import { browseScope } from '../repository-query-keys.model'

type BrowsePage = Extract<Awaited<ReturnType<typeof run>>, { status: 'ok' }>
export function usePublicRepositories(subject: string) {
  return useRepository().usePagedView('browse', {
    queryKey: browseScope(subject),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page: BrowsePage) => page.nextCursor ?? undefined,
    queryFn: async ({ signal, pageParam: after }) => {
      const result = await run({ data: { subject, after }, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })
}
