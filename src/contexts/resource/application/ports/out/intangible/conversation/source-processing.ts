import type {
  Conversation,
  ConversationAttachment,
  ConversationMediaResolution,
} from '../../../../../domain/intangible/conversation/conversation.ts'

/** Reads and writes the same policy generation after rechecking its current binding and authorization. */
export interface ConversationSourceStore {
  read: () => Promise<Conversation | undefined>
  resolve: (
    source: { id: string; at: number },
    result: ConversationMediaResolution,
  ) => Promise<Conversation | undefined>
  write: <T>(
    apply: (current: Conversation, save: (next: Conversation) => void) => T,
  ) => Promise<T | undefined>
}

export interface ConversationMediaProvider {
  download: (sourceId: string) => Promise<Uint8Array | Exclude<ConversationMediaResolution, string>>
  parse: (
    attachment: ConversationAttachment,
    label: string,
    bytes: Uint8Array,
  ) => Promise<ConversationMediaResolution>
  reportBlocked: (status: number | string) => void
}
