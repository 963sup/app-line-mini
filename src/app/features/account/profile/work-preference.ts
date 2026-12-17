import { useMutation, useQuery } from '@tanstack/react-query'
import { run } from '../../../../routes/functions/account/profile/work-preference.functions'

export function useWorkPreference(subject: string, enabled: boolean) {
  const query = useQuery({
    queryKey: ['account.workPreference.read', subject],
    enabled,
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async ({ signal }) => {
      const result = await run({ data: { subject, action: 'read' }, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })
  const change = useMutation({
    mutationFn: async (target: { repositoryId: string; ownerGeneration: number } | null) => {
      if (!query.data) throw Error('Missing preference revision')
      const version = query.data.version
      const result = await run({
        data: target
          ? { subject, action: 'set', version, target }
          : { subject, action: 'clear', version },
      })
      if (result.status !== 'ok') throw result
    },
    onSettled: async () => {
      await query.refetch()
    },
  })
  return { query, change }
}
