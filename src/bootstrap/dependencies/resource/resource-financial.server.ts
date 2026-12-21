import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'
import {
  budgetGovernanceEnabled,
  executeFinancialPoints,
  readFinancialPointsReceipt,
} from '../../../contexts/operations/contracts/resource-application.api.ts'
import type {
  BudgetDependencies,
  DisbursementDependencies,
  PointsDependencies,
} from '../../../contexts/operations/contracts/resource-application.api.ts'
import {
  isAccountMember,
  mayManageOwners,
} from '../../../contexts/governance/contracts/organization-application.api.ts'
import { firestoreBudget } from '../../../contexts/operations/adapters/outbound/persistence/resource/firestore/resource-budget.server.ts'
import { firestoreDisbursements } from '../../../contexts/operations/adapters/outbound/persistence/resource/firestore/resource-disbursement.server.ts'
import {
  firestorePoints,
  listPointWallets,
} from '../../../contexts/operations/adapters/outbound/persistence/resource/firestore/resource-points.server.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import {
  accountPublicProfileLabels,
  accountUserExists,
  readAccountMembershipsInScope,
  readAccountOwnership,
} from '../../operations/account/account-collaboration.server.ts'
import { governedAccountIds } from '../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-governance.server.ts'
import { contentFileRevisionExists } from '../../../contexts/operations/adapters/outbound/persistence/resource/firestore/resource-file-references.server.ts'
import {
  readRepositoryScopeState,
  readRepositorySummary,
} from '../../operations/repository/repository-collaboration.server.ts'

const accountFacts = {
  userExists: accountUserExists,
  ownership: (scope: TransactionScope, id: string) => readAccountOwnership(id, scope),
  mayManage: mayManageOwners,
}

/** Supply current source facts, never a second financial policy. */
export function budgetDependencies(
  unitOfWork: UnitOfWork = firestoreUnitOfWork(),
): BudgetDependencies {
  return {
    ...accountFacts,
    unitOfWork,
    store: firestoreBudget,
    repository: readRepositorySummary,
    repositoryState: async (scope, id) => {
      const value = await readRepositoryScopeState(scope, id)
      return (
        value && {
          ownerId: value.ownerId,
          ownerGeneration: Number(value.incarnation),
          archived: value.archived,
        }
      )
    },
  }
}

/** The sole Points ledger checks budget governance inside the same scope. */
export function pointsDependencies(
  unitOfWork: UnitOfWork = firestoreUnitOfWork(),
): PointsDependencies {
  return {
    ...accountFacts,
    unitOfWork,
    requiresBudget: (scope, enterpriseId) =>
      budgetGovernanceEnabled(enterpriseId, firestoreBudget(scope)),
    store: firestorePoints,
    listWallets: listPointWallets,
    memberships: readAccountMembershipsInScope,
    organizations: governedAccountIds,
    isMember: isAccountMember,
  }
}

/** Budget, decision and ledger movement retain one Unit of Work. */
export function disbursementDependencies(
  unitOfWork: UnitOfWork = firestoreUnitOfWork(),
): DisbursementDependencies {
  const points = pointsDependencies(unitOfWork)
  return {
    ...accountFacts,
    unitOfWork,
    store: firestoreBudget,
    repository: readRepositorySummary,
    disbursements: firestoreDisbursements,
    isMember: isAccountMember,
    memberLabels: accountPublicProfileLabels,
    evidenceExists: (scope, repositoryId, evidence) =>
      contentFileRevisionExists(scope, repositoryId, evidence.fileId, evidence.revisionId),
    readPointsReceipt: (scope, actor, target) =>
      readFinancialPointsReceipt(scope, actor, target, points),
    movePoints: (scope, actor, intentId, movement, now) =>
      executeFinancialPoints(actor, movement, points, now, scope, intentId),
  }
}
