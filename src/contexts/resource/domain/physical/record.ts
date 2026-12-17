import type { Balance, Holding, Item, ItemDetails } from './item.ts'
import { sameHolding, validHolding, validItem } from './item.ts'

export type ReceiptInput = ItemDetails & { action: 'receive'; quantity: number; to: Holding }
export type Change =
  | { action: 'issue' | 'transfer' | 'return'; from: Holding; to: Holding; quantity: number }
  | { action: 'consume'; from: Holding; quantity: number }
  | { action: 'adjust'; from: Holding; quantity: number }
  | { action: 'retire' | 'disable' | 'enable' }

export type InventoryRecord = Readonly<{
  itemId: string
  version: number
  requestId: string
  actorId: string
  occurredAt: number
  referenceId?: string
  change: ReceiptInput | Change
}>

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
  return items.every(validItem) ? items : undefined
}

/** Adjustment sets a counted balance. A retired item retains its last custody snapshot. */
export function changeItem(item: Item, change: Change): Item | undefined {
  if (!validItem(item) || item.status === 'retired' || !Number.isSafeInteger(item.version + 1))
    return
  const version = item.version + 1
  if (change.action === 'retire') return { ...item, status: 'retired', version }
  if (change.action === 'enable')
    return item.status === 'disabled' ? { ...item, status: 'active', version } : undefined
  if (item.status !== 'active') return
  if (change.action === 'disable') return { ...item, status: 'disabled', version }
  if (!('from' in change)) return
  const { from, quantity } = change
  if (!validHolding(from) || !Number.isSafeInteger(quantity) || quantity < 0) return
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
      if (!validHolding(to) || sameHolding(from, to)) return
      if (action === 'issue' && (from.custodianId || !to.custodianId)) return
      if (action === 'return' && (!from.custodianId || to.custodianId)) return
      if (action === 'transfer' && Boolean(from.custodianId) !== Boolean(to.custodianId)) return
      const index = balances.findIndex((b) => sameHolding(b, to))
      const prior = index < 0 ? 0 : balances.splice(index, 1)[0].quantity
      balances.push({ ...to, quantity: prior + quantity })
    }
  }
  const next = { ...item, version, balances }
  return validItem(next) ? next : undefined
}
