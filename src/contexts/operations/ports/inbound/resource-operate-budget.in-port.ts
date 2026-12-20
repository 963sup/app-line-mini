import type { BudgetGeneration, BudgetScope } from '../../contracts/resource-public.api.ts'
import type { BudgetChange } from '../../domain/resource-financial-budget.aggregate.ts'

export type BudgetOperation = BudgetScope &
  (
    | { action: 'read'; rateHistory?: boolean }
    | { action: 'list'; affiliationVersion?: number; after?: string }
    | (BudgetGeneration & { action: 'readHistorical' })
    | (BudgetChange & { requestId: string })
  )
