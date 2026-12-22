import { useQuery, useQueryClient } from '@tanstack/react-query'
import { usePointsWallets } from './finance-points-wallets-query.model'
import { useEffect, useMemo } from 'react'
import type { AccountDirectoryEntry } from '../../../../../contexts/governance/contracts/organization-client.api'

import { formatNumber } from '@/interfaces/app/i18n/i18n-formatting.model'
import { pointsScope } from '../finance-query-keys.model'
import { run } from '../../../../../contexts/operations/adapters/inbound/functions/resource/financial/points/points.functions'

type Wallet = { enterprise?: string; organization?: string }

function resolveIssuer(
  selected: AccountDirectoryEntry | undefined,
  accounts: ReadonlyArray<AccountDirectoryEntry>,
  wallet: Wallet | undefined,
  first?: string,
) {
  if (!selected) return
  if (selected.kind === 'Enterprise') return selected.id
  if (selected.kind === 'Organization') return selected.enterpriseId
  if (wallet) {
    if (wallet.enterprise) return wallet.enterprise
    if (wallet.organization) return accounts.find((a) => a.id === wallet.organization)?.enterpriseId
    return first
  }
  // Do not pick an arbitrary enterprise on a personal screen outside the ledger.
  const issuers = new Set(accounts.map((a) => (a.kind === 'Enterprise' ? a.id : a.enterpriseId)))
  issuers.delete(undefined)
  if (issuers.size === 1) return issuers.values().next().value
}

/** Show only the authenticated holder's confirmed amount. Ambiguous personal scopes require an explicit wallet. */
export function usePersonalPoints(
  subject: string,
  selected: AccountDirectoryEntry | undefined,
  accounts: ReadonlyArray<AccountDirectoryEntry>,
  wallet: Wallet | undefined,
  pathname: string,
) {
  const needsDefault =
    selected?.kind === 'User' && wallet && !wallet.enterprise && !wallet.organization
  const wallets = usePointsWallets(subject, needsDefault ? 'observe' : 'off')
  const enterprise = resolveIssuer(selected, accounts, wallet, wallets.data?.enterpriseIds[0])
  const client = useQueryClient()
  const balanceKey = useMemo(
    () => [...pointsScope(subject), enterprise, 'balance'],
    [subject, enterprise],
  )
  useEffect(() => {
    if (enterprise && (pathname === '/notifications' || pathname === '/points'))
      void client.invalidateQueries({ queryKey: balanceKey, exact: true }, { cancelRefetch: false })
  }, [client, balanceKey, pathname, enterprise])
  const query = useQuery({
    queryKey: balanceKey,
    enabled: !!enterprise,
    queryFn: async ({ signal }) => {
      const result = await run({
        signal,
        data: {
          action: 'read',
          expectedSubject: subject,
          userId: subject,
          enterpriseId: enterprise,
          balanceOnly: true,
        },
      })
      if (result.status !== 'ok' || !('balance' in result)) throw result
      return result.balance
    },
  })
  const amount = !query.isError && query.data != null ? formatNumber(query.data) + ' P' : undefined
  const name =
    accounts.find((a) => a.id === enterprise)?.name ?? enterprise?.slice(-8).toUpperCase()
  return { enterprise, amount, name, text: amount ? name + ' · ' + amount : undefined }
}
