import type { KnowledgeEntry } from './resource-information-knowledge-entry.aggregate.ts'

/** Both operations participate in the transaction that reads the current source authorization. */
export interface KnowledgeEntryStore {
  /** Null blocks an existing record with a different identity or ownership generation. */
  read: () => Promise<KnowledgeEntry | null | undefined>
  save: (record: KnowledgeEntry) => void
}
