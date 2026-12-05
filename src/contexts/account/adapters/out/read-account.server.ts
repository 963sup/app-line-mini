import { personalAccount } from './personal-account.server.ts'
import { authorizeAccountRead } from '../../../iam/composition/account-access.server.ts'
import type { AccountAccess } from '../../application/ports/out/read-account.ts'

export const accountAccess: AccountAccess = {
  canRead: authorizeAccountRead,
  async find(id) {
    const user = await personalAccount(id)
    return user && { id: user.id, createdAt: user.createdAt }
  },
}
