import type { AddressObserver } from '../../features/account/address-links/account-address-links.entry'
import type { AccountDirectoryEntry } from '../../../../contexts/governance/contracts/organization-client.api'

import { createContext, useContext } from 'react'
import type { useAccountDirectory } from '../../features/account/directory/account-directory.entry'
import type { MiniAppAccount } from '../../features/iam/iam-public.entry'

export const MiniAppContext = createContext<{
  Address: typeof AddressObserver
  account: MiniAppAccount
  resourceOwners: ReadonlyArray<{ id: string; name: string }>
  directory?: ReturnType<typeof useAccountDirectory>
  selected?: AccountDirectoryEntry
  refreshSession: () => void
} | null>(null)
export const useMiniAppContext = () => useContext(MiniAppContext)
