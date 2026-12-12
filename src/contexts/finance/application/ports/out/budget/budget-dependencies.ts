import type { TransactionScope } from '../../../../../../core/transaction/scope.ts'
import type { UnitOfWork } from '../../../../../../core/transaction/unit-of-work.ts'
import type { Budget, BudgetScope } from '../../../../domain/budget/budget.ts'

export type BudgetReceipt = {
  requestId: string
  actorId: string
  intent: string
  budgetVersion: number
  parentVersion?: number
}

export interface BudgetStore {
  read(target: BudgetScope): Promise<Budget | undefined>
  readReceipt(enterpriseId: string, requestId: string): Promise<BudgetReceipt | undefined>
  save(record: Budget): void | Promise<void>
  createReceipt(enterpriseId: string, receipt: BudgetReceipt): void | Promise<void>
}

type Ownership = {
  members: readonly string[]
  directOwners: readonly string[]
  enterpriseId?: string | null
  enterpriseAffiliationVersion?: number
}

export interface BudgetDependencies {
  unitOfWork: UnitOfWork
  store(scope: TransactionScope): BudgetStore
  userExists(scope: TransactionScope, uid: string): Promise<boolean>
  ownership(scope: TransactionScope, id: string): Promise<Ownership | undefined>
  repository(
    scope: TransactionScope,
    id: string,
    actor: string,
  ): Promise<
    | {
        ownerId: string
        ownerGeneration: number
        archived: boolean
      }
    | undefined
  >
  mayManage(actor: string, ownership: Ownership): boolean
}
