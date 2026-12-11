/** A baseline records agreed conditions when known; an empty condition is not a performance decision. */
export type ContractItem = Readonly<{
  id: string
  name: string
  quantity: string
  unit: string
  priceMinor: number
  currency: string
  delivery: string
  acceptance: string
}>

/** Conditions are bounded text; no text is a valid representation of an unrecorded term. */
export function isContractItemConditionText(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 512
}

/** Validate the item without inventing delivery or acceptance requirements. */
export function validContractItem(item: Omit<ContractItem, 'id'>) {
  return (
    [item.name, item.unit].every((value) => value.trim().length > 0) &&
    [item.delivery, item.acceptance].every(isContractItemConditionText) &&
    /^\d{1,12}(?:\.\d{1,6})?$/.test(item.quantity) &&
    /[1-9]/.test(item.quantity) &&
    Number.isSafeInteger(item.priceMinor) &&
    item.priceMinor >= 0 &&
    item.priceMinor < 1e15 &&
    /^[A-Z]{3}$/.test(item.currency)
  )
}

export function validContractItems(items: readonly Omit<ContractItem, 'id'>[]) {
  return items.length > 0 && items.every(validContractItem)
}
