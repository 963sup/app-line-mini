import type {
  ConversationMessage,
  SummaryTopic,
} from '../../../../../domain/intangible/conversation/conversation.ts'

/** 提供者只接收已通過政策的本文及引用，不取得外部平台成員識別。 */
export type SummaryProvider = (input: {
  question?: string
  previous: Array<SummaryTopic>
  messages: Array<Pick<ConversationMessage, 'id' | 'at' | 'text'>>
}) => Promise<Array<SummaryTopic>>
