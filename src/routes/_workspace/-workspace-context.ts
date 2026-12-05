import type { AccountDirectoryEntry } from '../../contexts/account/contracts/index'
import { createContext, useContext } from 'react'
import type { useAccountDirectory } from '../../contexts/account/ui'
import type { MiniAppAccount } from '../../contexts/iam/ui'

export const WorkspaceContext = createContext<{
  account: MiniAppAccount
  resourceOwners: readonly { id: string; name: string }[]
  directory?: ReturnType<typeof useAccountDirectory>
  selected?: AccountDirectoryEntry
  refreshSession: () => void
} | null>(null)
export const useWorkspace = () => useContext(WorkspaceContext)
