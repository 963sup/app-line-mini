export const contractFields = ['title', 'partyA', 'partyB', 'terms'] as const
export const contractItemFields = [
  'name',
  'quantity',
  'unit',
  'priceMinor',
  'currency',
  'delivery',
  'acceptance',
] as const
type Fields<K extends string> = Record<K, string>
export type ContractDocument = Fields<(typeof contractFields)[number]> & {
  items: Fields<(typeof contractItemFields)[number]>[]
}

function hasFields<K extends string>(value: unknown, fields: readonly K[]): value is Fields<K> {
  return (
    typeof value === 'object' &&
    value !== null &&
    fields.every((key) => typeof Reflect.get(value, key) === 'string')
  )
}

export function isContractDocument(value: unknown): value is ContractDocument {
  if (!hasFields(value, contractFields)) return false
  const items: unknown = Reflect.get(value, 'items')
  return Array.isArray(items) && items.every((item) => hasFields(item, contractItemFields))
}
