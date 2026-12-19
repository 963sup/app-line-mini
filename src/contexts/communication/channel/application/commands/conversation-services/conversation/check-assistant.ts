import type { CheckAssistant } from '../../../ports/out/conversation-services/conversation/assistant-check.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/scope.ts'
import type { UnitOfWork } from '../../../../../../../core/transaction/unit-of-work.ts'
import type { DailySpend } from '../../../ports/out/conversation-services/conversation/daily-spend.ts'
import {
  ConversationAuthorizationLost,
  ConversationBudgetExceeded,
  dailyBudget,
} from './daily-budget.ts'

/** A manager may test before opting into collection. Recheck the binding when reserving spend. */
export async function checkAssistant(ports: {
  snapshot: UnitOfWork['run']
  unit: UnitOfWork
  binding: (scope: TransactionScope) => Promise<{ revision: string } | undefined>
  bot: () => Promise<string>
  spend: (scope: TransactionScope, destination: string) => DailySpend
  limit: number
  now: () => number
  check: CheckAssistant
}) {
  const binding = await ports.snapshot(ports.binding)
  if (!binding) return { status: 'forbidden' } as const
  const destination = await ports.bot().catch(() => undefined)
  if (!destination) return { status: 'bot-unavailable' } as const
  const authorized = async (scope: TransactionScope) =>
    (await ports.binding(scope))?.revision === binding.revision
  const reserve = dailyBudget({
    unit: ports.unit,
    store: (scope) => ports.spend(scope, destination),
    authorized,
    limit: ports.limit,
    now: ports.now,
  })
  try {
    const result = await ports.check(reserve)
    if (!(await ports.snapshot(authorized))) return { status: 'forbidden' } as const
    return { status: 'ok', ...result } as const
  } catch (error) {
    if (error instanceof ConversationAuthorizationLost) return { status: 'forbidden' } as const
    if (error instanceof ConversationBudgetExceeded) return { status: 'budget-exceeded' } as const
    throw error
  }
}
