export type Evidence = Readonly<{ documentId: string; revisionId: string }>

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

export type Baseline = Readonly<{
  title: string
  state: 'active'
  parties: readonly [string, string]
  terms: string
  items: readonly ContractItem[]
  evidence: readonly Evidence[]
}>

export type ContractIntent = {
  requestId: string
  title: string
  parties: readonly [string, string]
  terms: string
  items: readonly Omit<ContractItem, 'id'>[]
  evidence: Evidence
}

export type ContractWriteIntent = ContractIntent | (
  Pick<ContractIntent, 'requestId' | 'items' | 'evidence'> & { contractId: string; expectedVersion: number }
)

export function validContractItem(item: Omit<ContractItem, 'id'>) {
  return (
    [item.name, item.unit, item.delivery, item.acceptance].every(
      (value) => value.trim().length > 0,
    ) &&
    /^\d{1,12}(?:\.\d{1,6})?$/.test(item.quantity) &&
    /[1-9]/.test(item.quantity) &&
    Number.isSafeInteger(item.priceMinor) &&
    item.priceMinor >= 0 &&
    item.priceMinor < 1e15 &&
    /^[A-Z]{3}$/.test(item.currency)
  )
}

export function registerContract(intent: ContractIntent, contractId: string): Baseline | undefined {
  if (
    !intent.items.length ||
    !intent.items.every(validContractItem) ||
    !intent.title.trim() ||
    !intent.terms.trim() ||
    intent.parties.some((party) => !party.trim()) ||
    intent.parties[0].trim() === intent.parties[1].trim()
  )
    return
  return {
    title: intent.title,
    state: 'active',
    parties: intent.parties,
    terms: intent.terms,
    items: intent.items.map((item, index) => ({
      ...item,
      id: index === 0 ? contractId : contractId + '/' + (index + 1),
    })),
    evidence: [intent.evidence],
  }
}

// Single-item registrations retain the receipt format issued with the original contract.
export function registrationFingerprint({ items, ...intent }: ContractWriteIntent) {
  return JSON.stringify(items.length === 1 ? { ...intent, item: items[0] } : { ...intent, items })
}
