import { changeItem, receiptItemCount, receiveItems } from '../../../domain/physical/record.ts'
import type { Item } from '../../../domain/physical/item.ts'
import type { InventoryIntent, InventoryStore } from '../../ports/out/physical/inventory.ts'

const conflict = { status: 'conflict' } as const
const invalid = { status: 'invalid' } as const

/** Caller supplies trusted identity, clock and current authorization on every attempt. */
export async function manageInventory(
  store: InventoryStore,
  actorId: string,
  canWrite: boolean,
  intent: InventoryIntent,
  occurredAt: number,
) {
  if (canWrite !== true || !actorId.trim()) return { status: 'forbidden' } as const
  const { requestId, referenceId, change } = intent
  if (
    !requestId.trim() ||
    !Number.isSafeInteger(occurredAt) ||
    (referenceId !== undefined && !referenceId.trim())
  )
    return invalid
  const prior = await store.prior(actorId, intent)
  if (prior === 'conflict') return conflict
  if (prior) return { status: 'ok', ids: prior.ids } as const
  let items: Array<Item>
  if (change.action === 'receive') {
    if (intent.itemId !== undefined) return invalid
    const count = receiptItemCount(change)
    if (count === undefined) return invalid
    const created = receiveItems(
      store.scope,
      change,
      Array.from({ length: count }, (_, i) => store.itemId(actorId, requestId, i)),
    )
    if (!created) return invalid
    items = created
  } else {
    if (!intent.itemId) return invalid
    const current = await store.get(intent.itemId)
    if (!current || current.version !== intent.expectedVersion) return conflict
    const next = changeItem(current, change)
    if (!next) return conflict
    items = [next]
  }
  const ids = items.map((i) => i.id)
  store.commit(
    actorId,
    { intent, ids },
    items.map((item) => ({
      item,
      record: {
        itemId: item.id,
        version: item.version,
        actorId,
        requestId,
        occurredAt,
        ...(referenceId && { referenceId }),
        change:
          change.action === 'receive' && change.trackingMode === 'individual'
            ? { ...change, quantity: 1 }
            : change,
      },
    })),
  )
  return { status: 'ok', ids } as const
}
