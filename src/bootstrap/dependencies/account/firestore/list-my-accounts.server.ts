import { visibleTeams } from '../../../../contexts/account/contracts/application.ts'
import type { AccountDirectory } from '../../../../contexts/account/contracts/application.ts'
import { canEnterAccount, canEnterTeam } from '../../../operations/iam/account-access.server.ts'
import {
  adminFirestore,
  firestoreTransaction,
  readFirestoreSnapshot,
} from '../../../../infrastructure/index.server.ts'
import { firestoreOwnership } from '../../../../infrastructure/persistence/account/firestore/ownership.server.ts'
import { personalAccount } from '../../../../infrastructure/persistence/account/firestore/personal-account.server.ts'

/** Bind the IAM decisions once. Read both selected and linked team owners in one snapshot. */
export const directory: AccountDirectory = {
  personalAccount,
  memberships: (subject) => firestoreOwnership(adminFirestore()).memberships(subject),
  canEnterAccount,
  listTeams(subject, accountId, onListed) {
    return readFirestoreSnapshot(adminFirestore(), (scope) => {
      const { db, transaction } = firestoreTransaction(scope)
      const ownership = firestoreOwnership(db)
      return visibleTeams(
        subject,
        accountId,
        (id) => ownership.readEffective(id, transaction),
        canEnterTeam,
        onListed,
      )
    })
  },
}
