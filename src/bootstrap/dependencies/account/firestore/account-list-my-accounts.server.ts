import { visibleTeams } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import type { AccountDirectory } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { readFirestoreSnapshot } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import {
  firestoreOwnership,
  ownershipInScope,
} from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-ownership.server.ts'
import { personalAccount } from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-personal-account.server.ts'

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
