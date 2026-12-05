import type { AccountDirectoryEntry } from '../../../account/contracts/index.ts'
import type { RepositoryOwner } from '../../domain/repository.ts'

export function toRepositoryOwner(account: AccountDirectoryEntry): RepositoryOwner {
  if (account.kind !== 'User' && account.kind !== 'Organization') {
    throw new Error('A repository owner must be a User or an Organization')
  }
  return { id: account.id, kind: account.kind }
}
