import type { KnowledgeEntry } from '../../../../domain/knowledge-entry/knowledge-entry.ts'

/** Both operations participate in the transaction that reads the current source authorization. */
export interface KnowledgeEntryStore {
  /** Null means this ID belongs to an earlier repository ownership generation. */
  read(): Promise<KnowledgeEntry | null | undefined>
  save(record: KnowledgeEntry): void
}
