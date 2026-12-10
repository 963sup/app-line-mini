import { validContractItems, type ContractItem } from '../contract-item/contract-item.ts'
import type { Evidence } from '../evidence/evidence.ts'
import type { Baseline } from '../baseline/baseline.ts'
export type ContractIntent = {
  requestId: string
  title: string
  parties: readonly [string, string]
  terms: string
  items: readonly Omit<ContractItem, 'id'>[]
  evidence: Evidence
}

export type ContractWriteIntent =
  | ContractIntent
  | (Pick<ContractIntent, 'requestId' | 'items' | 'evidence'> & {
      contractId: string
      expectedVersion: number
    })

export function registerContract(intent: ContractIntent, contractId: string): Baseline | undefined {
  if (
    !validContractItems(intent.items) ||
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
