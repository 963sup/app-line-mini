import type { Tool } from '../../domain/channel-confirmed-item-confirmed-tools.service.ts'
import type { Conversation } from '../../domain/channel-conversation.aggregate.ts'

type ConversationLocation = { destination: string; groupId: string }

/** Projects each snapshot in the same read scope that verifies viewer and binding eligibility. */
export type ReadConversationRows = <T>(
  subject: string,
  state: 'pending' | 'managed',
  project: (record: Conversation, location: ConversationLocation, tools?: Array<Tool>) => Array<T>,
) => Promise<Array<T>>
