import type { ConversationSummary } from '../../../../../domain/intangible/conversation/conversation.ts'

export interface ConversationResponsePorts {
  subjectFor: (userId: string) => Promise<string | undefined>
  read: (subject: string) => Promise<ConversationSummary | null | undefined>
  deliver: (
    userId: string,
    summary: ConversationSummary | null | undefined,
    subject: string | undefined,
  ) => Promise<boolean>
}
