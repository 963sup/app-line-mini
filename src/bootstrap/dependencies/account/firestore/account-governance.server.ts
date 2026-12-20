import type { Firestore } from 'firebase-admin/firestore'
import { readFirestoreSnapshot } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { readAccountGovernance as readGovernance } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import { ownershipInScope } from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-ownership.server.ts'
import { affiliatedOrganizations } from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-governance.server.ts'

export { governedAccountIds } from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-governance.server.ts'

export function readAccountGovernance(db: Firestore, subject: string, accountId: string) {
  return readFirestoreSnapshot(db, (scope) =>
    readGovernance(subject, accountId, ownershipInScope(scope).read, () =>
      affiliatedOrganizations(scope, accountId),
    ),
  )
}
