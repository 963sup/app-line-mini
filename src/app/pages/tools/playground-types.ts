import type { AccountDirectoryEntry } from '../../../contexts/account/contracts/client'
import type { MiniAppAccount } from '../../../contexts/iam/contracts/client'

export type PlaygroundSession = {
  account: MiniAppAccount
  accounts: readonly AccountDirectoryEntry[]
  owners: readonly { id: string; name: string }[]
  defaultOwner: string
  refreshSession: () => void
}
