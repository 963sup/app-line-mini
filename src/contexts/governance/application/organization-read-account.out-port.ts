import type { User } from '../domain/organization-account-user.model.ts'

export type AccountAccess = {
  canRead?: (principalId: string, accountId: string) => boolean
  find: (accountId: string) => Promise<Pick<User, 'id' | 'createdAt'> | null>
}
