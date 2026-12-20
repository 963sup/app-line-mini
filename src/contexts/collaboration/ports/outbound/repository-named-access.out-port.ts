import type { DirectGrantIntent } from '../../domain/repository-grants.policy.ts'
import type { RepositoryRole } from '../../contracts/repository-public.api.ts'

export type NamedAccessCommand = { ownerId: string; repositoryId: string } & (
  | { action: 'inspect-people' }
  | { action: 'inspect-direct' }
  | DirectGrantIntent<RepositoryRole>
)
