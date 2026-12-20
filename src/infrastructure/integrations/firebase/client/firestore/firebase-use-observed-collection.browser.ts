import { useQuery } from '@tanstack/react-query'
import { useLiveQuery } from '@tanstack/react-db'
import type { firestoreCollection } from './firebase-collection.browser'

/** Share one source identity per authenticated QueryClient and named capability.
 * A live observer alone acquires rows. Query owns the identity lifetime, not the source data.
 * Replacing a failed source identity lets every reader recover together.
 */
export function useObservedCollection<T extends { id: string }>(
  capability: string,
  subject: string | undefined,
  create: (subject: string) => ReturnType<typeof firestoreCollection<T>>,
) {
  const source = useQuery({
    queryKey: ['live-source', capability, subject ?? null],
    queryFn: () => {
      if (!subject) throw new Error('Missing live source subject')
      return create(subject)
    },
    initialData: () => (subject ? create(subject) : undefined),
    enabled: false,
    gcTime: 0,
    staleTime: Infinity,
    structuralSharing: false,
  })
  const query = useLiveQuery(() => (subject ? source.data : undefined))
  return {
    ...query,
    data: query.data ?? [],
    error: source.error ?? source.data?.getFailure(),
    refetch: () => source.refetch(),
  }
}
