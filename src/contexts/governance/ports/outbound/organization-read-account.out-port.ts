import type { User } from '../../domain/organization-account-user.entity.ts'

export type AccountAccess = {
  canRead?: (principalId: string, accountId: string) => boolean
  find: (accountId: string) => Promise<Pick<User, 'id' | 'createdAt'> | null>
}
