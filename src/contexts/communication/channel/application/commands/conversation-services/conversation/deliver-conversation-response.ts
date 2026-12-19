import type { UnitOfWork } from '../../../../../../../core/transaction/unit-of-work.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/scope.ts'
import type {
  Conversation,
  ConversationSummary,
} from '../../../../domain/conversation/conversation.ts'
import type { ConversationResponsePorts } from '../../../ports/out/conversation-services/conversation/response-delivery.ts'

/** 有已識別的群組成員才查閱受政策保護的摘要。缺少內容時仍可核對同一事件先前的投遞結果。 */
export async function deliverConversationResponse(
  userId: string | undefined,
  ports: ConversationResponsePorts,
) {
  if (!userId) return false
  const subject = await ports.subjectFor(userId)
  const summary = subject ? await ports.read(subject) : undefined
  // Use the same second identity lookup as locale selection. Reassignment must never forward the previous subject's summary.
  const current = await ports.subjectFor(userId)
  return ports.deliver(userId, current === subject ? summary : undefined, current)
}

/** Revalidate after reserving the private push. Every evidence mutation advances this revision. */
export async function maySendConversationAnswer(
  summary: ConversationSummary | undefined | null,
  resolve: () => Promise<string | undefined>,
  snapshot: UnitOfWork['run'],
  read: (scope: TransactionScope) => Promise<Conversation | undefined>,
  permitted: (scope: TransactionScope, current: Conversation) => Promise<boolean>,
) {
  if (summary?.answerRevision === undefined) return !summary?.topics.some((t) => t.citations)
  const subject = await resolve()
  if (!subject) return false
  return snapshot(async (scope) => {
    const current = await read(scope)
    return (
      !!current &&
      (summary.memberSubject ?? current.policy.subject) === subject &&
      current.revision === summary.answerRevision &&
      summary.topics.length > 0 &&
      summary.topics.every(
        (t) => t.citations?.length && t.citations.every((c) => c.policyId === current.policy.id),
      ) &&
      (await permitted(scope, current))
    )
  })
}
