import { doc, onSnapshot, Timestamp } from 'firebase/firestore'
import { firebaseFirestore } from '../../../integrations/firebase/client/firestore'
import { useEffect, useState } from 'react'
import { keepPreviousData, queryOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import { isOwnerAccountId, type AccountDirectoryEntry, type TeamSummary } from '../contracts/index'

async function readDirectory(subject: string, workspace: string | undefined, signal: AbortSignal) {
  // Let a synchronous unsubscribe cancel the query before starting network I/O.
  await Promise.resolve()
  signal.throwIfAborted()
  const response = await fetch('/api/account/list-my-accounts', {
    signal,
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ accountId: workspace }),
  })
  if (response.status === 401) return { state: 'login' } as const
  if (response.status === 403 && workspace && workspace !== subject)
    return { state: 'revoked' } as const
  if (!response.ok) throw response
  const { accounts, teams }: { accounts: AccountDirectoryEntry[]; teams: TeamSummary[] } =
    await response.json()
  const personal = accounts.find((account) => account.kind === 'User' && account.id === subject)
  if (!personal) throw new Error('平台身分已變更')
  const selected = accounts.find((account) => account.id === workspace) ?? personal
  return { state: 'ready', accounts, selected, teams } as const
}

function accountDirectoryOptions(subject: string, workspace?: string) {
  return queryOptions({
    queryKey: ['account.list-my-accounts', subject, workspace ?? null],
    queryFn: ({ signal }) => readDirectory(subject, workspace, signal),
    placeholderData: keepPreviousData,
    retry: false,
    gcTime: 0,
  })
}

export function useAccountDirectory(subject: string, workspace?: string) {
  const query = useQuery(accountDirectoryOptions(subject, workspace))
  const client = useQueryClient()
  const [subscriptionError, setSubscriptionError] = useState<Error>()
  const [attempt, retry] = useState(0)
  useEffect(() => {
    setSubscriptionError(undefined)
    const db = firebaseFirestore()
    const scopes = workspace && isOwnerAccountId(workspace) ? [subject, workspace] : [subject]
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
          const changed = previousChange !== undefined &&
            (change ? !previousChange?.isEqual(change) : previousChange !== null)
          previousChange = change
          if (changed) {
            void client.invalidateQueries({ queryKey: ['account.list-my-accounts', subject] })
            if (scopeId !== subject)
              void client.invalidateQueries({
                predicate: ({ queryKey }) =>
                  queryKey[0] !== 'account.list-my-accounts' && queryKey.includes(scopeId),
              })
          }
        },
        (error) => {
          if (!active) return
          if (scopeId !== workspace || error.code !== 'permission-denied') {
            setSubscriptionError(error)
            return
          }
          const { queryKey } = accountDirectoryOptions(subject, workspace)
          void client.cancelQueries({ queryKey }).then(() => {
            if (active) client.setQueryData(queryKey, { state: 'revoked' })
          })
          void client.resetQueries({
            predicate: ({ queryKey }) =>
              queryKey[0] !== 'account.list-my-accounts' && queryKey.includes(scopeId),
          })
        },
      )
    })
    return () => {
      active = false
      for (const unsubscribe of unsubscribes) unsubscribe()
    }
  }, [attempt, client, subject, workspace])
  if (subscriptionError) return { ...query, data: undefined, error: subscriptionError, isError: true, refetch: () => {
    retry(count => count + 1)
    return query.refetch()
  } }
  return query
}
