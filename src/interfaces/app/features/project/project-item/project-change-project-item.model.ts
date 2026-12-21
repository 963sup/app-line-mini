import { useMutation, useQueryClient } from '@tanstack/react-query'
import { refreshFamilies } from '../../../query/query-refresh.model'
import { projectKeys } from '../project-query-keys.model'
import { run as submitProjectItem } from '../../../../../contexts/collaboration/adapters/inbound/functions/project/project-item/manage-issue-items.functions'
import type { InferOutput } from 'valibot'
import type { manageIssueItemsContract } from '../../../../../contexts/collaboration/contracts/project-item-manage-issue-items.contract'

/**
 * Add may target any selected owner; remove has a known owner.
 * Both wait for the actor-scoped projection refresh after confirmed writes.
 */
export function useProjectItemChange(subject: string, ownerId: string, onCommitted?: () => void) {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: async (command: InferOutput<typeof manageIssueItemsContract.input>) => {
      const result = await submitProjectItem({ data: command })
      if (result.status !== 'ok') throw result
    },
    onSuccess: async (_, command) => {
      await refreshFamilies(cache, [
        command.action === 'add'
          ? projectKeys.ownerScope(subject)
          : projectKeys.list(subject, ownerId),
      ])
      onCommitted?.()
    },
  })
}
