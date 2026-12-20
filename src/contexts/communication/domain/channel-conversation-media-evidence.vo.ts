import type { Conversation } from './channel-conversation.aggregate.ts'
import type { ConversationEvidence } from './channel-conversation-evidence.service.ts'

/** The caller verifies the policy owner before using this projection. */
export function searchableSource(
  row: ConversationEvidence,
  policy: Pick<Conversation['policy'], 'processAttachmentContent' | 'includeMediaInAnswers'>,
) {
  if ('removed' in row) return
  const { id, at, position, version, attachment, content } = row
  if (!attachment) return { id, at, position, version, text: row.text }
  if (
    policy.processAttachmentContent &&
    policy.includeMediaInAnswers &&
    content?.version === version &&
    typeof content.text === 'string' &&
    content.text.trim() &&
    content.text.length <= 1000
  )
    return { id, at, position, version, text: content.text }
}
