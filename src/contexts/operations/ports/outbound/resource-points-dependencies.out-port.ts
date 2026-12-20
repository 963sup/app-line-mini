import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'
import type { UnitOfWork } from '../../../../core/transaction/transaction-unit-of-work.core.ts'
import type { PointsAccount } from '../../domain/resource-financial-points-account.aggregate.ts'
import type { PointsStore } from '../../domain/resource-financial-points.repository.ts'

/** Only the Account facts required by the Points policy, in the current transaction. */
type PointsOwnership = {
  members: ReadonlyArray<string>
  directOwners: ReadonlyArray<string>
  enterpriseId?: string | null
  enterpriseAffiliationVersion?: number
}

/** Consumer-owned outbound capabilities; source Account and IAM contracts are supplied by composition. */
export interface PointsDependencies {
  unitOfWork: UnitOfWork
  requiresBudget: (scope: TransactionScope, issuerId: string) => Promise<boolean>
  store: (scope: TransactionScope, issuerId: string) => PointsStore
  listWallets: (scope: TransactionScope, userId: string) => Promise<Array<PointsAccount>>
  userExists: (scope: TransactionScope, userId: string) => Promise<boolean>
  ownership: (scope: TransactionScope, accountId: string) => Promise<PointsOwnership | undefined>
  memberships: (
    scope: TransactionScope,
    userId: string,
  ) => Promise<ReadonlyArray<{ id: string; enterpriseId?: string | null }>>
  organizations: (scope: TransactionScope, enterpriseId: string) => Promise<Array<string>>
  isMember: (userId: string, facts?: PointsOwnership) => boolean
  mayManage: (userId: string, facts: PointsOwnership) => boolean
}

/** Points-specific decisions derived from current Account/IAM facts within the same unit of work. */
export interface PointsAccess {
  actorId: string
  issuerId: string
  sourceOrganizationId?: string
  affiliationVersion?: number
  canManage: boolean
  canGrant: boolean
  targetMember: boolean
}
