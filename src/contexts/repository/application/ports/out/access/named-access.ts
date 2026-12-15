import type { RepositoryRole } from './manage-access.ts'

export type NamedAccessCommand = { ownerId: string; repositoryId: string } & (
  | { action: 'inspect-people' }
  | { action: 'inspect-direct' }
  | { action: 'set-role'; uid: string; role: RepositoryRole | null; version: number }
  | { action: 'grant-direct' | 'revoke-direct'; uid: string; version: number }
)
