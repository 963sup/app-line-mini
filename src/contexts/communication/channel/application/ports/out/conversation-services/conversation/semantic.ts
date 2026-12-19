import type { Conversation } from '../../../../../domain/conversation/conversation.ts'

export interface EmbeddingProvider {
  embed: (texts: Array<string>, prepared: Conversation) => Promise<Array<Array<number>>>
}
export interface SemanticEvidenceReader {
  nearest: (
    policy: string,
    vector: Array<number>,
  ) => Promise<Array<{ id: string; version: number }>>
}
