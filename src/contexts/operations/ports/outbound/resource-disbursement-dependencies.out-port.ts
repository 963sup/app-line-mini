import type {
  BudgetIdentity,
  Disbursement,
  FinancialReceipt,
  FinancialTransactionRef,
  FixedEvidence,
} from '../../contracts/resource-public.api.ts'
import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'
import type { BudgetDependencies, BudgetStore } from './resource-budget-dependencies.out-port.ts'

export interface DisbursementStore {
  read: (enterpriseId: string, id: string) => Promise<Disbursement | undefined>
  list: (
    scope: BudgetIdentity,
    beneficiaryId: string | undefined,
    after?: string,
  ) => Promise<{ records: Array<Disbursement>; nextCursor: string | null }>
  /** Scan one physical page. The caller rechecks each repository and both generations. */
  pending: (
    enterpriseId: string,
    organizationId: string,
    affiliationVersion: number,
    repositoryId?: string,
    after?: string,
  ) => Promise<{ records: Array<Disbursement>; nextCursor: string | null }>
  checkoutSummary: (scope: BudgetIdentity) => Promise<{
    pending: number
    executed: number
    rejected: number
    reversed: number
    points: number
  }>
  /** Exact session matches or the latest ten decisions for this beneficiary only. */
  ownCheckouts: (beneficiaryId: string, ids?: ReadonlyArray<string>) => Promise<Array<Disbursement>>
  listOwn: (
    beneficiaryId: string,
    after?: string,
  ) => Promise<{ records: Array<Disbursement>; nextCursor: string | null }>
  create: (record: Disbursement) => void | Promise<void>
  save: (record: Disbursement) => void | Promise<void>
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

export interface DisbursementDependencies extends Pick<
  BudgetDependencies,
  'unitOfWork' | 'userExists' | 'ownership' | 'repository' | 'mayManage'
> {
  /** Settlement cannot resize allocations or create budget command receipts. */
  store: (scope: TransactionScope) => Pick<BudgetStore, 'read' | 'save'>
  disbursements: (scope: TransactionScope) => DisbursementStore
  isMember: (actor: string, ownership?: Parameters<BudgetDependencies['mayManage']>[1]) => boolean
  evidenceExists: (
    scope: TransactionScope,
    repositoryId: string,
    evidence: FixedEvidence,
  ) => Promise<boolean>
  memberLabels: (
    scope: TransactionScope,
    ids: ReadonlyArray<string>,
  ) => Promise<ReadonlyMap<string, { displayName?: string }>>
  readPointsReceipt: (
    scope: TransactionScope,
    actor: string,
    target: FinancialTransactionRef,
  ) => Promise<FinancialReceipt | undefined>
  /** Executes Points source policy and stages its writes inside this same scope. No separate commit. */
  movePoints: (
    scope: TransactionScope,
    actor: string,
    intentId: string,
    movement: Movement,
    now: number,
  ) => Promise<
    | { status: 'ok'; transactionId: string }
    | { status: 'forbidden' | 'conflict' | 'invalid' | 'not-found' }
  >
}
