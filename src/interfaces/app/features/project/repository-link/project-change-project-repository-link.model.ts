import { refreshFamilies } from '../../../query/query-refresh.model'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { projectKeys } from '../project-query-keys.model'
import { run } from '../../../../../contexts/collaboration/adapters/inbound/functions/project/repository-link/manage-repository-links.functions'

import type { InferOutput } from 'valibot'
import type { manageRepositoryLinksContract } from '../../../../../contexts/collaboration/contracts/project-repository-link-manage-repository-links.contract'

type LinkChange = Omit<InferOutput<typeof manageRepositoryLinksContract.input>, 'subject'>

/** Link or unlink from either resource screen. Clear selection only on confirmation,
 * then refresh the current viewer's project list and its detail queries. */
export function useProjectRepositoryLink(
  subject: string,
  ownerId: string,
  onCommitted?: () => void,
) {
  const client = useQueryClient()
  const change = useMutation({
    mutationFn: async (command: LinkChange) => {
      const result = await run({ data: { ...command, subject } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () => {
      onCommitted?.()
      return refreshFamilies(client, [projectKeys.list(subject, ownerId)])
    },
  })
  return {
    changeLink: change.mutate,
    isPending: change.isPending,
    isError: change.isError,
    error: change.error,
  }
}
