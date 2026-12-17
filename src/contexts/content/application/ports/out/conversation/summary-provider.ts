import type {
  ConversationMessage,
  SummaryTopic,
} from '../../../../domain/conversation/conversation.ts'

/** 提供者只接收已通過政策的本文及引用，不取得 LINE 成員識別。 */
export type SummaryProvider = (input: {
  question?: string
  previous: Array<SummaryTopic>
  messages: Array<ConversationMessage>
}) => Promise<Array<SummaryTopic>>
