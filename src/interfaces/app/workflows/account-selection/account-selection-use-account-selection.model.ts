import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useAccountDirectory } from '@/interfaces/app/features/account/directory/account-directory.entry'
import { updateAccountResourceQueries } from './account-selection-update-account-resource-queries.model'

export function useAccountSelection(
  subject: string,
  selectedAccountId: string | undefined,
  resourceOwnerRoute = false,
) {
  const client = useQueryClient()
  const onAccountAccessChanged = useCallback(
    (ownerId: string, access: 'changed' | 'revoked') => {
      updateAccountResourceQueries(client, subject, ownerId, access)
    },
    [client, subject],
  )
  return useAccountDirectory(subject, selectedAccountId, onAccountAccessChanged, resourceOwnerRoute)
}
