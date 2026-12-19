import { visibleTeams } from '../../../../contexts/governance/organization/contracts/application.ts'
import type { AccountDirectory } from '../../../../contexts/governance/organization/contracts/application.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { readFirestoreSnapshot } from '../../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import {
  firestoreOwnership,
  ownershipInScope,
} from '../../../../infrastructure/persistence/organization/firestore/ownership.server.ts'
import { personalAccount } from '../../../../infrastructure/persistence/organization/firestore/personal-account.server.ts'

/** Read both selected and linked team owners in one snapshot. */
export const directory: AccountDirectory = {
  personalAccount,
  memberships: (subject) => firestoreOwnership(adminFirestore()).memberships(subject),
  listTeams(subject, accountId, onListed) {
    return readFirestoreSnapshot(adminFirestore(), (scope) => {
      return visibleTeams(
        subject,
        accountId,
        ownershipInScope(scope).readEffective,
        undefined,
        onListed,
      )
    })
  },
}
