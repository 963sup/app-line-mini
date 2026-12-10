import { personalAccount } from '../../../../infrastructure/persistence/account/firestore/personal-account.server.ts'
import { authorizeAccountRead } from '../../../operations/iam/account-access.server.ts'
import type { AccountAccess } from '../../../../contexts/account/contracts/persistence.ts'

export const accountAccess: AccountAccess = {
  canRead: authorizeAccountRead,
  async find(id) {
    const user = await personalAccount(id)
    return user && { id: user.id, createdAt: user.createdAt }
  },
}
