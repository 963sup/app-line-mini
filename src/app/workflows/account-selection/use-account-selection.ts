import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useAccountDirectory } from '@/app/features/account/directory'
import { updateAccountResourceQueries } from './update-account-resource-queries'

export function useAccountSelection(subject: string, selectedAccountId: string | undefined) {
  const client = useQueryClient()
  const onAccountAccessChanged = useCallback(
    (ownerId: string, access: 'changed' | 'revoked') => {
      updateAccountResourceQueries(client, subject, ownerId, access)
    },
    [client, subject],
  )
  return useAccountDirectory(subject, selectedAccountId, onAccountAccessChanged)
}
