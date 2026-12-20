import type { ExpenseDraft } from '../../contracts/resource-public.api.ts'

/** Draft changes and claim submission share the current source transaction. */
export type ExpenseDraftStore<TDraft extends ExpenseDraft = ExpenseDraft> = {
  /** Null means the stored identity, ownership generation or source does not match. Only undefined is absent. */
  read: () => Promise<TDraft | undefined | null>
  save: (record: TDraft) => void
  remove: () => void
}
