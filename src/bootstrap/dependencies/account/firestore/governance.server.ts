import type { Firestore } from 'firebase-admin/firestore'
import { readFirestoreSnapshot } from '../../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { readAccountGovernance as readGovernance } from '../../../../contexts/iam/contracts/application.ts'
import { ownershipInScope } from '../../../../infrastructure/persistence/iam/firestore/ownership.server.ts'
import { affiliatedOrganizations } from '../../../../infrastructure/persistence/iam/firestore/governance.server.ts'

export { governedAccountIds } from '../../../../infrastructure/persistence/iam/firestore/governance.server.ts'

export function readAccountGovernance(db: Firestore, subject: string, accountId: string) {
  return readFirestoreSnapshot(db, (scope) =>
    readGovernance(subject, accountId, ownershipInScope(scope).read, () =>
      affiliatedOrganizations(scope, accountId),
    ),
  )
}
