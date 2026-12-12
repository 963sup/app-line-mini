import type { TransactionScope } from '../../../../../../core/transaction/scope.ts'
import type { BudgetScope } from '../../../../domain/budget/budget.ts'
import type { Disbursement, FixedEvidence } from '../../../../domain/disbursement/disbursement.ts'
import type { BudgetDependencies } from '../budget/budget-dependencies.ts'

export interface DisbursementStore {
  read(enterpriseId: string, id: string): Promise<Disbursement | undefined>
  list(
    scope: BudgetScope & { affiliationVersion: number; ownerGeneration: number },
    beneficiaryId: string | undefined,
    after?: string,
  ): Promise<{ records: Disbursement[]; nextCursor: string | null }>
  listOwn(
    beneficiaryId: string,
    after?: string,
  ): Promise<{ records: Disbursement[]; nextCursor: string | null }>
  create(record: Disbursement): void | Promise<void>
  save(record: Disbursement): void | Promise<void>
}

type Movement = {
  enterpriseId: string
  organizationId?: string
  userId: string
  reason: string
} & (
  | { action: 'grant'; amount: number; requestId: string }
  | { action: 'reverse'; transactionId: string }
)

export interface DisbursementDependencies extends BudgetDependencies {
  disbursements(scope: TransactionScope): DisbursementStore
  isMember(actor: string, ownership?: Parameters<BudgetDependencies['mayManage']>[1]): boolean
  evidenceExists(
    scope: TransactionScope,
    repositoryId: string,
    evidence: FixedEvidence,
  ): Promise<boolean>
  memberLabels(
    scope: TransactionScope,
    ids: readonly string[],
  ): Promise<ReadonlyMap<string, { displayName?: string }>>
  readPointsReceipt(
    scope: TransactionScope,
    actor: string,
    target: {
      enterpriseId: string
      organizationId?: string
      userId: string
      financeIntentId: string
      transactionId: string
    },
  ): Promise<{ id: string; delta: number; type: string; reversalOf?: string } | undefined>
  /** Executes Points source policy and stages its writes inside this same scope. No separate commit. */
  movePoints(
    scope: TransactionScope,
    actor: string,
    intentId: string,
    movement: Movement,
    now: number,
  ): Promise<
    | { status: 'ok'; transactionId: string }
    | { status: 'forbidden' | 'conflict' | 'invalid' | 'not-found' }
  >
}
