import { doc, onSnapshot, Timestamp, type FirestoreError } from 'firebase/firestore'
import { firebaseFirestore } from '../../../../infrastructure/integrations/firebase/client/firestore/firestore.browser'
import { useEffect, useEffectEvent, useState } from 'react'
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
  })
}

export function useAccountDirectory(
  subject: string,
  selectedAccountId: string | undefined,
  onAccountAccessChanged: (accountId: string, access: 'changed' | 'revoked') => void,
) {
  // No selected account and an explicit personal selection return the same directory and no teams.
  const accountId = selectedAccountId === subject ? undefined : selectedAccountId
  const options = accountDirectoryOptions(subject, accountId)
  const query = useQuery(options)
  const client = useQueryClient()
  const [attempt, retry] = useState(0)
  const invalidateAccess = (scopeId: string) => {
    void client.invalidateQueries({ queryKey: accountDirectoryScope(subject) })
    onAccountAccessChanged(scopeId, 'changed')
  }
  // The personal signal has to survive owner navigation to keep its last server revision.
  const personalError = useAccessSignal(subject, attempt, invalidateAccess)
  const ownerError = useAccessSignal(
    isOwnerAccountId(accountId) ? accountId : undefined,
    attempt,
    invalidateAccess,
    (scopeId, error) => {
      if (error.code !== 'permission-denied') return false
      // Query cancels and reverts synchronously before returning the settlement promise.
      void client.cancelQueries({ queryKey: options.queryKey, exact: true })
      client.setQueryData(options.queryKey, { state: 'revoked' })
      onAccountAccessChanged(scopeId, 'revoked')
      return true
    },
  )
  const subscriptionError = personalError ?? ownerError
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

function useAccessSignal(
  scopeId: string | undefined,
  attempt: number,
  onChange: (scopeId: string) => void,
  onError?: (scopeId: string, error: FirestoreError) => boolean,
) {
  const [failure, setFailure] = useState<{
    scopeId: string
    attempt: number
    error: FirestoreError
  }>()
  // A callback can arrive after a new scope commits but before the old listener is disposed.
  const changed = useEffectEvent((id: string, revision: number) => {
    if (id === scopeId && revision === attempt) onChange(id)
  })
  const failed = useEffectEvent((id: string, revision: number, error: FirestoreError) => {
    if (id !== scopeId || revision !== attempt) return
    if (!onError?.(id, error)) setFailure({ scopeId: id, attempt: revision, error })
  })
  useEffect(() => {
    setFailure(undefined)
    if (!scopeId) return
    let active = true
    let lastServerChange: Timestamp | null | undefined
    const unsubscribe = onSnapshot(
      doc(firebaseFirestore(), 'workspaceAccessChanges', scopeId),
      { includeMetadataChanges: true },
      (snapshot) => {
        if (!active || snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return
        const value: unknown = snapshot.get('changedAt')
        const change = value instanceof Timestamp ? value : null
        const previous = lastServerChange
        lastServerChange = change
        if (previous !== undefined && (change ? !previous?.isEqual(change) : previous !== null))
          changed(scopeId, attempt)
      },
      (error) => {
        if (active) failed(scopeId, attempt, error)
      },
    )
    return () => {
      active = false
      unsubscribe()
    }
  }, [scopeId, attempt])
  if (scopeId === failure?.scopeId && attempt === failure?.attempt) return failure.error
}
