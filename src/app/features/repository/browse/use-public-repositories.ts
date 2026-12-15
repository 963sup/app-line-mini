import { useInfiniteQuery } from '@tanstack/react-query'
import { run } from '../../../../routes/functions/repository/browse/browse-resources.functions'
import { browseScope } from '../query-keys'

type BrowsePage = Extract<Awaited<ReturnType<typeof run>>, { status: 'ok' }>
export function usePublicRepositories(subject: string) {
  return useInfiniteQuery({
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
