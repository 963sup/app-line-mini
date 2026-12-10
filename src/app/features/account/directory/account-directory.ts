import { doc, onSnapshot, Timestamp } from 'firebase/firestore'
import { firebaseFirestore } from '../../../../infrastructure/integrations/firebase/client/firestore/firestore.browser'
import { useEffect, useState } from 'react'
import { keepPreviousData, queryOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  isOwnerAccountId,
  type AccountDirectoryEntry,
  type TeamSummary,
} from '../../../../contexts/account/contracts/client'

async function readDirectory(
  subject: string,
  selectedAccountId: string | undefined,
  signal: AbortSignal,
) {
  // Let a synchronous unsubscribe cancel the query before starting network I/O.
  await Promise.resolve()
  signal.throwIfAborted()
  const response = await fetch('/api/account/list-my-accounts', {
    signal,
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ accountId: selectedAccountId }),
  })
  if (response.status === 401) return { state: 'login' } as const
  if (response.status === 403 && selectedAccountId && selectedAccountId !== subject)
    return { state: 'revoked' } as const
  if (!response.ok) throw response
  const { accounts, teams }: { accounts: AccountDirectoryEntry[]; teams: TeamSummary[] } =
    await response.json()
  const personal = accounts.find((account) => account.kind === 'User' && account.id === subject)
  if (!personal) throw new Error('平台身分已變更')
  const selected = accounts.find((account) => account.id === selectedAccountId) ?? personal
  return { state: 'ready', accounts, selected, teams } as const
}

export const accountDirectoryScope = (subject: string) =>
  ['account.list-my-accounts', subject] as const

function accountDirectoryOptions(subject: string, selectedAccountId?: string) {
  return queryOptions({
    queryKey: [...accountDirectoryScope(subject), selectedAccountId ?? null],
    queryFn: ({ signal }) => readDirectory(subject, selectedAccountId, signal),
    placeholderData: keepPreviousData,
    retry: false,
    gcTime: 0,
  })
}

export function useAccountDirectory(
  subject: string,
  selectedAccountId: string | undefined,
  onAccountAccessChanged: (accountId: string, access: 'changed' | 'revoked') => void,
) {
  const query = useQuery(accountDirectoryOptions(subject, selectedAccountId))
  const client = useQueryClient()
  const [subscriptionError, setSubscriptionError] = useState<Error>()
  const [attempt, retry] = useState(0)
  useEffect(() => {
    setSubscriptionError(undefined)
    const db = firebaseFirestore()
    const scopes =
      selectedAccountId && isOwnerAccountId(selectedAccountId)
        ? [subject, selectedAccountId]
        : [subject]
    let active = true
    const unsubscribes = scopes.map((scopeId) => {
      let previousChange: Timestamp | null | undefined
      return onSnapshot(
        doc(db, 'workspaceAccessChanges', scopeId),
        { includeMetadataChanges: true },
        (snapshot) => {
          if (!active || snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return
          const value: unknown = snapshot.get('changedAt')
          const change = value instanceof Timestamp ? value : null
          const changed =
            previousChange !== undefined &&
            (change ? !previousChange?.isEqual(change) : previousChange !== null)
          previousChange = change
          if (changed) {
            void client.invalidateQueries({ queryKey: accountDirectoryScope(subject) })
            onAccountAccessChanged(scopeId, 'changed')
          }
        },
        (error) => {
          if (!active) return
          if (scopeId !== selectedAccountId || error.code !== 'permission-denied') {
            setSubscriptionError(error)
            return
          }
          const { queryKey } = accountDirectoryOptions(subject, selectedAccountId)
          void client.cancelQueries({ queryKey, exact: true }).then(() => {
            if (active) client.setQueryData(queryKey, { state: 'revoked' })
          })
          onAccountAccessChanged(scopeId, 'revoked')
        },
      )
    })
    return () => {
      active = false
      for (const unsubscribe of unsubscribes) unsubscribe()
    }
  }, [attempt, client, onAccountAccessChanged, subject, selectedAccountId])
  if (subscriptionError)
    return {
      ...query,
      data: undefined,
      error: subscriptionError,
      isError: true,
      refetch: () => {
        retry((count) => count + 1)
        return query.refetch()
      },
    }
  return query
}
