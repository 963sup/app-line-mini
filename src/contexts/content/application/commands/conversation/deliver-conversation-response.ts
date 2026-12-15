import type { ConversationSummary } from '../../../domain/conversation/conversation.ts'

/** 有已識別的群組成員才查閱受政策保護的摘要。缺少內容時仍可核對同一事件先前的投遞結果。 */
export async function deliverConversationResponse(
  userId: string | undefined,
  ports: {
    subjectFor: (userId: string) => Promise<string | undefined>
    read: (subject: string) => Promise<ConversationSummary | null | undefined>
    deliver: (userId: string, summary: ConversationSummary | null | undefined) => Promise<boolean>
  },
) {
  if (!userId) return false
  const subject = await ports.subjectFor(userId)
  const summary = subject ? await ports.read(subject) : undefined
  return ports.deliver(userId, summary)
}
