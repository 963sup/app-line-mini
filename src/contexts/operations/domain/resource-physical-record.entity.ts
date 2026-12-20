import type { Balance, Holding, Item, ItemDetails } from './resource-physical-item.aggregate.ts'
import {
  isValidHolding,
  isValidItem,
  quantity as itemQuantity,
  sameHolding,
} from './resource-physical-item.aggregate.ts'

export type ReceiptInput = ItemDetails & { action: 'receive'; quantity: number; to: Holding }
const movement = ['issue', 'transfer', 'return'] as const
const lifecycle = ['retire', 'disable', 'enable'] as const
export type Change =
  | { action: (typeof movement)[number]; from: Holding; to: Holding; quantity: number }
  | { action: 'consume'; from: Holding; quantity: number }
  | { action: 'adjust'; from: Holding; quantity: number }
  | { action: (typeof lifecycle)[number] }

export type InventoryRecord = Readonly<{
  itemId: string
  version: number
  requestId: string
  actorId: string
  occurredAt: number
  referenceId?: string
  change: ReceiptInput | Change
}>

const changes: ReadonlySet<unknown> = new Set<Change['action']>([
  ...movement,
  'consume',
  'adjust',
  ...lifecycle,
])

/** The same change vocabulary gates new transitions and historical records. */
export function isInventoryChange(action: unknown): action is Change['action'] {
  return changes.has(action)
}

/** Record the quantity received by this item, preserving the original batch on the request receipt. */
export function inventoryRecord(
  item: Item,
  change: InventoryRecord['change'],
  source: Pick<InventoryRecord, 'actorId' | 'requestId' | 'occurredAt' | 'referenceId'>,
): InventoryRecord {
  return {
    itemId: item.id,
    version: item.version,
    actorId: source.actorId,
    requestId: source.requestId,
    occurredAt: source.occurredAt,
    ...(source.referenceId && { referenceId: source.referenceId }),
    change: change.action === 'receive' ? { ...change, quantity: itemQuantity(item) } : change,
  }
}

/** Determine the admitted number of new item IDs before a caller allocates them. */
export function receiptItemCount(input: Pick<ReceiptInput, 'trackingMode' | 'quantity'>) {
  if (
    !['individual', 'quantity'].includes(input.trackingMode) ||
    !Number.isSafeInteger(input.quantity) ||
    input.quantity <= 0
  )
    return
  if (input.trackingMode === 'quantity') return 1
  if (input.quantity > 100) return
  return input.quantity
}

/** An individual receipt creates one item per generated ID. */
export function receiveItems(
  scope: Item['scope'],
  input: ReceiptInput,
  ids: ReadonlyArray<string>,
): Array<Item> | undefined {
  const { action: _action, quantity, to, ...details } = input
  const count = receiptItemCount(input)
  if (
    count === undefined ||
    ids.length !== count ||
    new Set(ids).size !== ids.length ||
    (ids.length > 1 && input.identifier !== undefined)
  )
    return
  const items = ids.map((id): Item => ({
    ...details,
    id,
    scope,
    version: 1,
    status: 'active',
    balances: [{ ...to, quantity: ids.length > 1 ? 1 : quantity }],
  }))
  return items.every(isValidItem) ? items : undefined
}

/** Adjustment sets a counted balance. A retired item retains its last custody snapshot. */
export function changeItem(item: Item, change: Change): Item | undefined {
  if (
    !isInventoryChange(change.action) ||
    !isValidItem(item) ||
    item.status === 'retired' ||
    !Number.isSafeInteger(item.version + 1)
  )
    return
  const version = item.version + 1
  if (change.action === 'retire') return { ...item, status: 'retired', version }
  if (change.action === 'enable')
    return item.status === 'disabled' ? { ...item, status: 'active', version } : undefined
  if (item.status !== 'active') return
  if (change.action === 'disable') return { ...item, status: 'disabled', version }
  if (!('from' in change)) return
  const { from, quantity } = change
  if (!isValidHolding(from) || !Number.isSafeInteger(quantity) || quantity < 0) return
  const before = item.balances.find((b) => sameHolding(b, from))?.quantity ?? 0
  const balances: Array<Balance> = item.balances.filter((b) => !sameHolding(b, from))
  if (change.action === 'adjust') {
    if (item.trackingMode !== 'quantity' || quantity === before) return
    if (quantity) balances.push({ ...from, quantity })
  } else {
    if (!quantity || quantity > before) return
    if (before > quantity) balances.push({ ...from, quantity: before - quantity })
    if (change.action === 'consume') {
      if (item.trackingMode !== 'quantity') return
    } else {
      const { to, action } = change
      if (!isValidHolding(to) || sameHolding(from, to)) return
      if (action === 'issue' && (from.custodianId || !to.custodianId)) return
      if (action === 'return' && (!from.custodianId || to.custodianId)) return
      if (action === 'transfer' && Boolean(from.custodianId) !== Boolean(to.custodianId)) return
      const index = balances.findIndex((b) => sameHolding(b, to))
      const prior = index < 0 ? 0 : balances.splice(index, 1)[0].quantity
      balances.push({ ...to, quantity: prior + quantity })
    }
  }
  const next = { ...item, version, balances }
  return isValidItem(next) ? next : undefined
}
