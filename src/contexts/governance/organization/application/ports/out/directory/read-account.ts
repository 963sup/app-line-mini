import type { User } from '../../../../domain/account/user.ts'

export type AccountAccess = {
  canRead?: (principalId: string, accountId: string) => boolean
  find: (accountId: string) => Promise<Pick<User, 'id' | 'createdAt'> | null>
}
