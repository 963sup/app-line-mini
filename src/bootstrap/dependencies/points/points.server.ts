import { financeBudgetEnabled } from '../finance/budget.server.ts'
import type { UnitOfWork } from '../../../core/transaction/unit-of-work.ts'
import type { PointsDependencies } from '../../../contexts/points/contracts/application.ts'
import { isAccountMember, mayManageOwners } from '../../../contexts/iam/contracts/application.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/integrations/firebase/admin/firestore/unit-of-work.server.ts'
import {
  firestorePoints,
  listPointWallets,
} from '../../../infrastructure/persistence/points/firestore/points.server.ts'
import {
  accountUserExists,
  readAccountOwnership,
  readAccountMembershipsInScope,
} from '../../operations/account/collaboration.server.ts'
import { affiliatedOrganizations } from '../../operations/account/enterprise-organizations.server.ts'

/** Bind the consumer ports to Account/IAM public capabilities and the selected transaction adapter. */
export function pointsDependencies(
  unitOfWork: UnitOfWork = firestoreUnitOfWork(),
): PointsDependencies {
  return {
    unitOfWork,
    requiresBudget: financeBudgetEnabled,
    store: firestorePoints,
    listWallets: listPointWallets,
    userExists: accountUserExists,
    ownership: (scope, id) => readAccountOwnership(id, scope),
    memberships: readAccountMembershipsInScope,
    organizations: affiliatedOrganizations,
    isMember: isAccountMember,
    mayManage: mayManageOwners,
  }
}
