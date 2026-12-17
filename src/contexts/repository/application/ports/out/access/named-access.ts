import type { DirectGrantIntent } from '../../../../domain/repository/grants.ts'
import type { RepositoryRole } from './manage-access.ts'

export type NamedAccessCommand = { ownerId: string; repositoryId: string } & (
  | { action: 'inspect-people' }
  | { action: 'inspect-direct' }
  | DirectGrantIntent<RepositoryRole>
)
