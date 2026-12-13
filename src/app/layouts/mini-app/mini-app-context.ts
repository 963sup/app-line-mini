import type { AccountDirectoryEntry } from '../../../contexts/account/contracts/client'
import { createContext, useContext } from 'react'
import type { useAccountDirectory } from '../../features/account/directory'
import type { MiniAppAccount } from '../../features/iam'

export const MiniAppContext = createContext<{
  account: MiniAppAccount
  resourceOwners: readonly { id: string; name: string }[]
  directory?: ReturnType<typeof useAccountDirectory>
  selected?: AccountDirectoryEntry
  refreshSession: () => void
} | null>(null)
export const useMiniAppContext = () => useContext(MiniAppContext)
