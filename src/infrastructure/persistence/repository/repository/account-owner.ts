import type { AccountDirectoryEntry } from '../../../../contexts/account/contracts/index.ts'
import type { RepositoryOwner } from '../../../../contexts/repository/contracts/persistence.ts'

export function toRepositoryOwner(account: AccountDirectoryEntry): RepositoryOwner {
  if (account.kind !== 'User' && account.kind !== 'Organization') {
    throw new Error('A repository owner must be a User or an Organization')
  }
  return { id: account.id, kind: account.kind }
}
