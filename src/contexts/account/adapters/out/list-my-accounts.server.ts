import { visibleTeams } from '../../application/queries/visible-teams.ts'
import { identityFirestore } from '../../../../integrations/firebase/admin/identity.server.ts'
import { canEnterAccount, canEnterTeam } from '../../../iam/composition/account-access.server.ts'
import { firestoreOwnership } from './firestore-ownership.server.ts'
import type { AccountDirectoryEntry } from '../../contracts/index.ts'
import type { AccountDirectory } from '../../application/ports/out/list-my-accounts.ts'

import { personalAccount } from './personal-account.server.ts'

export const directory: AccountDirectory = async subject => {
  const personal = await personalAccount(subject)
  if (!personal) return []
  const accounts: AccountDirectoryEntry[] = [{ id: subject, name: personal.name || '個人帳戶', kind: 'User' }]
  for (const row of await firestoreOwnership(identityFirestore()).memberships(subject)) {
    if (canEnterAccount(subject, row.memberId)) accounts.push({
      id: row.id, name: row.name, ...(row.canCreateEnterprise && { canCreateEnterprise: true }), kind: row.id.startsWith('enterprise:') ? 'Enterprise' : 'Organization',
    })
  }
  return accounts
}

export async function listTeams(subject: string, accountId: string) {
  return visibleTeams(subject, accountId, firestoreOwnership(identityFirestore()).read, canEnterTeam)
}
