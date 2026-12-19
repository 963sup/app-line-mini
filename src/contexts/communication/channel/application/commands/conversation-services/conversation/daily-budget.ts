import type { UnitOfWork } from '../../../../../../../core/transaction/unit-of-work.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/scope.ts'
import type { DailySpend } from '../../../ports/out/conversation-services/conversation/daily-spend.ts'
import { reserveDailySpend } from '../../../../../../operations/resource/contracts/index.ts'

export class ConversationBudgetExceeded extends Error {}
export class ConversationAuthorizationLost extends Error {}

export function dailyBudget(ports: {
  unit: UnitOfWork
  store: (scope: TransactionScope) => DailySpend
  authorized: (scope: TransactionScope) => Promise<boolean>
  limit: number
  now: () => number
}) {
  return async (maximum: number) => {
    const day = await ports.unit.run(async (scope) => {
      if (!(await ports.authorized(scope)))
        throw new ConversationAuthorizationLost('群組模型授權已失效')
      const key = new Date(ports.now()).toISOString().slice(0, 10)
      const store = ports.store(scope)
      const next = reserveDailySpend(await store.read(key), maximum, ports.limit)
      if (next === null) throw new ConversationBudgetExceeded('群組每日模型預算不足')
      store.save(key, next)
      return key
    })
    let closed = false
    return async (actual: number) => {
      if (closed || !Number.isSafeInteger(actual) || actual < 0 || actual > maximum)
        throw Error('模型用量無效')
      closed = true
      // Settlement only releases unused funds on the original day, never grants access.
      await ports.unit.run(async (scope) => {
        const store = ports.store(scope)
        const amount = await store.read(day)
        if (!Number.isSafeInteger(amount) || amount < maximum) throw Error('模型預留額無效')
        store.save(day, amount - maximum + actual)
      })
    }
  }
}
