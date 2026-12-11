import { canEnterAccount, canEnterTeam } from '../../../../contexts/iam/contracts/persistence.ts'
import { visibleTeams } from '../../../../contexts/account/contracts/persistence.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreOwnership } from '../../../../infrastructure/persistence/account/firestore/ownership.server.ts'
import type { AccountDirectoryEntry } from '../../../../contexts/account/contracts/index.ts'
import type { AccountDirectory } from '../../../../contexts/account/contracts/persistence.ts'

import { personalAccount } from '../../../../infrastructure/persistence/account/firestore/personal-account.server.ts'

export const directory: AccountDirectory = async (subject) => {
  const personal = await personalAccount(subject)
  if (!personal) return []
  const accounts: AccountDirectoryEntry[] = [
    { id: subject, name: personal.name || '個人帳戶', kind: 'User' },
  ]
  const memberships = await firestoreOwnership(adminFirestore()).memberships(subject)
  const visible = new Set(
    memberships.filter((row) => canEnterAccount(subject, row.memberId)).map((row) => row.id),
  )
  for (const row of memberships) {
    if (canEnterAccount(subject, row.memberId))
      accounts.push({
        id: row.id,
        name: row.name,
        ...(row.enterpriseId &&
          visible.has(row.enterpriseId) && { enterpriseId: row.enterpriseId }),
        ...(row.canCreateEnterprise && { canCreateEnterprise: true }),
        kind: row.id.startsWith('enterprise:') ? 'Enterprise' : 'Organization',
      })
  }
  return accounts
}

export async function listTeams(subject: string, accountId: string) {
  return visibleTeams(subject, accountId, firestoreOwnership(adminFirestore()).read, canEnterTeam)
}
