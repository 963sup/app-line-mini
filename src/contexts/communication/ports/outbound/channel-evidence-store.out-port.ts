import type { ConversationEvidence } from '../../domain/channel-conversation-evidence.service.ts'

/** All methods share the authorized conversation's group and transaction. */
export interface ConversationEvidenceStore {
  similarityFor: (query: string) => (text: string) => number
  vectorPage?: (
    policy: string,
    before?: number,
  ) => Promise<{ rows: Array<ConversationEvidence>; before?: number }>
  vectorPut?: (policy: string, id: string, version: number, vector: Array<number>) => void
  reindex?: (
    policyId: string,
    before: number | undefined,
    now: number,
    media: boolean,
  ) => Promise<{ updated: number; before?: number }>
  lookup?: (
    policyId: string,
    query: string,
    afterId?: string,
  ) => Promise<Array<ConversationEvidence>>
  load: (policyId: string, ids: Array<string>) => Promise<Array<ConversationEvidence>>
  put: (policyId: string, expiresAt: number, row: ConversationEvidence) => void
  page: (
    policyId: string,
    before: number | undefined,
    limit: number,
  ) => Promise<Array<ConversationEvidence>>
}
