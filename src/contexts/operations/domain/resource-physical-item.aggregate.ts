import type { ResourceScope } from '../../../core/resource/resource-scope.core.ts'

export type Holding = Readonly<{ location?: string; custodianId?: string }>
export type Balance = Holding & Readonly<{ readonly quantity: number }>
export type ItemDetails = Readonly<{
  name: string
  unit: string
  trackingMode: 'individual' | 'quantity'
  category?: string
  specification?: string
  identifier?: string
  expiresAt?: number
}>
export type Item = ItemDetails &
  Readonly<{
    id: string
    scope: ResourceScope
    version: number
    status: 'active' | 'disabled' | 'retired'
    balances: ReadonlyArray<Balance>
  }>

export function sameHolding(a: Holding, b: Holding) {
  return a.location === b.location && a.custodianId === b.custodianId
}

export function quantity(item: Item) {
  return item.balances.reduce((sum, b) => sum + b.quantity, 0)
}

export function isValidHolding(h: Holding) {
  return [h.location, h.custodianId].every((x) => x === undefined || x.trim().length > 0)
}

export function isValidItem(item: Item) {
  const total = quantity(item)
  return (
    Boolean(item.id.trim() && item.scope.id.trim() && item.name.trim() && item.unit.trim()) &&
    ['individual', 'quantity'].includes(item.trackingMode) &&
    ['active', 'disabled', 'retired'].includes(item.status) &&
    [item.category, item.specification, item.identifier].every(
      (x) => x === undefined || x.trim().length > 0,
    ) &&
    (item.expiresAt === undefined || Number.isSafeInteger(item.expiresAt)) &&
    Number.isSafeInteger(item.version) &&
    item.version > 0 &&
    Number.isSafeInteger(total) &&
    (item.trackingMode === 'quantity' || total === 1) &&
    item.balances.every(
      (b, i) =>
        isValidHolding(b) &&
        Number.isSafeInteger(b.quantity) &&
        b.quantity > 0 &&
        item.balances.findIndex((other) => sameHolding(b, other)) === i,
    )
  )
}
