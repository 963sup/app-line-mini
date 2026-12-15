import type { TransactionScope } from '../../../core/transaction/scope.ts'
import type { UnitOfWork } from '../../../core/transaction/unit-of-work.ts'
import { budgetGovernanceEnabled } from '../../../contexts/finance/contracts/application.ts'
import type { BudgetDependencies } from '../../../contexts/finance/contracts/application.ts'
import { mayManageOwners } from '../../../contexts/iam/contracts/application.ts'
import { firestoreBudget } from '../../../infrastructure/persistence/finance/firestore/budget.server.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/index.server.ts'
import {
  accountUserExists,
  readAccountOwnership,
} from '../../operations/account/collaboration.server.ts'
import {
  readRepositoryScopeState,
  readRepositorySummary,
} from '../../operations/repository/collaboration.server.ts'

/** Inject current source facts through named contracts in the caller's transaction. */
export function budgetDependencies(
  unitOfWork: UnitOfWork = firestoreUnitOfWork(),
): BudgetDependencies {
  return {
    unitOfWork,
    store: firestoreBudget,
    userExists: accountUserExists,
    ownership: (scope, id) => readAccountOwnership(id, scope),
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
    mayManage: mayManageOwners,
  }
}

/** Same-scope source policy for Points direct-entry enforcement. */
export function financeBudgetEnabled(scope: TransactionScope, enterpriseId: string) {
  return budgetGovernanceEnabled(enterpriseId, firestoreBudget(scope))
}
