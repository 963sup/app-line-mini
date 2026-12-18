import { visibleTeams } from '../../../../contexts/iam/contracts/application.ts'
import type { AccountDirectory } from '../../../../contexts/iam/contracts/application.ts'
import { canEnterAccount, canEnterTeam } from '../../../operations/iam/account-access.server.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { readFirestoreSnapshot } from '../../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import {
  firestoreOwnership,
  ownershipInScope,
} from '../../../../infrastructure/persistence/iam/firestore/ownership.server.ts'
import { personalAccount } from '../../../../infrastructure/persistence/iam/firestore/personal-account.server.ts'

/** Bind the IAM decisions once. Read both selected and linked team owners in one snapshot. */
export const directory: AccountDirectory = {
  personalAccount,
  memberships: (subject) => firestoreOwnership(adminFirestore()).memberships(subject),
  canEnterAccount,
  listTeams(subject, accountId, onListed) {
    return readFirestoreSnapshot(adminFirestore(), (scope) => {
      return visibleTeams(
        subject,
        accountId,
        ownershipInScope(scope).readEffective,
        canEnterTeam,
        onListed,
      )
    })
  },
}
