import { authorizedConversation } from './channel-permits-conversation-policy.query.ts'
import { recordQuestionUsage } from '../domain/channel-conversation.aggregate.ts'
import type { Conversation } from '../domain/channel-conversation.aggregate.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'

/** One attempt covers embedding and generation, including lexical fallback.
 * Reauthorize and commit usage before each provider call, outside the provider itself.
 */
export function questionBudget(
  subject: string,
  prepared: Conversation,
  ports: {
    unit: UnitOfWork
    store: (scope: TransactionScope) => {
      read: () => Promise<Conversation | undefined>
      save: (record: Conversation) => void
    }
    permitted: (scope: TransactionScope, record: Conversation) => Promise<boolean>
  },
) {
  let reservation: Promise<boolean> | undefined
  const account = (characters: number, first: boolean) =>
    ports.unit.run(async (scope) => {
      const store = ports.store(scope)
      const current = await authorizedConversation(
        await store.read(),
        { policyId: prepared.policy.id, revision: prepared.revision, subject },
        (record) => ports.permitted(scope, record),
      )
      if (!current) return false
      const next = recordQuestionUsage(current, characters, first)
      if (!next) return false
      store.save(next)
      return true
    })
  return async (characters: number) => {
    const first = !reservation
    reservation ??= account(characters, true)
    if (!(await reservation)) throw Error('問答額度或授權已失效')
    if (!first && !(await account(characters, false))) throw Error('問答授權已失效')
  }
}
