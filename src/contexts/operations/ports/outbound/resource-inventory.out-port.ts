import type { Item } from '../../domain/resource-physical-item.aggregate.ts'
import type {
  Change,
  InventoryRecord,
  ReceiptInput,
} from '../../domain/resource-physical-record.entity.ts'

export type InventoryIntent = { requestId: string; referenceId?: string } & (
  | { change: ReceiptInput; itemId?: never; expectedVersion?: never }
  | { change: Change; itemId: string; expectedVersion: number }
)
export type InventoryReceipt = { intent: InventoryIntent; ids: Array<string> }

/** Bind to a single authorized scope and generation inside the caller's transaction. */
export type InventoryStore = {
  scope: Item['scope']
  itemId: (actor: string, request: string, index: number) => string
  get: (id: string) => Promise<Item | undefined>
  /** Compare the entire intent structurally, independent of key order. The caller decides replay. */
  prior: (
    actor: string,
    intent: InventoryIntent,
  ) => Promise<{ ids: Array<string>; matchesIntent: boolean } | undefined>
  commit: (
    actor: string,
    receipt: InventoryReceipt,
    entries: ReadonlyArray<{ item: Item; record: InventoryRecord }>,
  ) => void
  list: (after?: string) => Promise<{ rows: Array<Item>; next?: string }>
  history: (id: string, before?: number) => Promise<Array<InventoryRecord>>
}
