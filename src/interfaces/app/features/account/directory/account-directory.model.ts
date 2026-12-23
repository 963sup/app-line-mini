import { listMyAccounts } from '../../../../../contexts/governance/adapters/inbound/functions/iam/directory/list-my-accounts.functions'
import { useEffect, useEffectEvent, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { isOwnerAccountId } from '../../../../../contexts/governance/contracts/organization-client.api'

import { accountDirectoryScope } from '../account-query-keys.model'

async function readDirectory(
  subject: string,
  selectedAccountId: string | undefined,
  signal: AbortSignal,
  resourceOwnerRoute: boolean,
) {
  // Let a synchronous unsubscribe cancel the query before starting network I/O.
  await Promise.resolve()
  signal.throwIfAborted()
  let result = await listMyAccounts({
    data: selectedAccountId ? { accountId: selectedAccountId } : {},
    signal,
  })
  // A direct repository grant does not imply membership of the owner account.
  if (result.status === 'forbidden' && resourceOwnerRoute && selectedAccountId)
    result = await listMyAccounts({ data: {}, signal })
  if (result.status === 'unauthenticated') return { state: 'login' } as const
  if (result.status === 'forbidden' && selectedAccountId && selectedAccountId !== subject)
    return { state: 'revoked' } as const
  if (result.status !== 'ok') throw new Error('平台身分已變更')
  const { accounts, teams, listedNames = [] } = result
  const personal = accounts.find((account) => account.kind === 'User' && account.id === subject)
  if (!personal) throw new Error('平台身分已變更')
  const selected = accounts.find((account) => account.id === selectedAccountId) ?? personal
  return { state: 'ready', accounts, selected, teams, listedNames } as const
}

export function useAccountDirectory(
  subject: string,
  selectedAccountId: string | undefined,
  onAccountAccessChanged: (accountId: string, access: 'changed' | 'revoked') => void,
  resourceOwnerRoute = false,
) {
  // No selected account and an explicit personal selection return the same directory and no teams.
  const accountId = selectedAccountId === subject ? undefined : selectedAccountId
  const query = useQuery({
    queryKey: [...accountDirectoryScope(subject), accountId ?? null, resourceOwnerRoute],
    queryFn: ({ signal }) => readDirectory(subject, accountId, signal, resourceOwnerRoute),
    placeholderData: keepPreviousData,
  })
  const [attempt, retry] = useState(0)
  // The personal signal has to survive owner navigation to keep its last server revision.
  const personalError = useAccessSignal(subject, attempt, onAccountAccessChanged)
  // Firestore's account signal is direct-roster only. Linked members use their personal signal.
  const selected = query.data?.state === 'ready' ? query.data.selected : undefined
  const ownerError = useAccessSignal(
    isOwnerAccountId(accountId) && selected?.id === accountId && !selected.viaEnterpriseTeam
      ? accountId
      : undefined,
    attempt,
    onAccountAccessChanged,
    (scopeId, error) => {
      if (
        !error ||
        typeof error !== 'object' ||
        !('code' in error) ||
        error.code !== 'permission-denied'
      )
        return false
      // A removed direct membership may still have a team source. Recheck on the server.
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
  onChange: (scopeId: string, access: 'changed') => void,
  onError?: (scopeId: string, error: unknown) => boolean,
) {
  const [failure, setFailure] = useState<{
    scopeId: string
    attempt: number
    error: unknown
  }>()
  // A callback can arrive after a new scope commits but before the old listener is disposed.
  const changed = useEffectEvent((id: string, revision: number) => {
    if (id === scopeId && revision === attempt) onChange(id, 'changed')
  })
  const failed = useEffectEvent((id: string, revision: number, error: unknown) => {
    if (id !== scopeId || revision !== attempt) return
    if (!onError?.(id, error)) setFailure({ scopeId: id, attempt: revision, error })
  })
  useEffect(() => {
    setFailure(undefined)
    if (!scopeId) return
    let active = true
    let unsubscribe: (() => void) | undefined
    void import('../access-signal/account-access-signal.entry')
      .then(({ watchAccountAccess }) => {
        if (!active) return
        unsubscribe = watchAccountAccess(
          scopeId,
          () => {
            if (active) changed(scopeId, attempt)
          },
          (error) => {
            if (active) failed(scopeId, attempt, error)
          },
        )
      })
      .catch((error) => {
        if (active) failed(scopeId, attempt, error)
      })
    return () => {
      active = false
      unsubscribe?.()
    }
  }, [scopeId, attempt])
  if (scopeId === failure?.scopeId && attempt === failure?.attempt) return failure.error
}
