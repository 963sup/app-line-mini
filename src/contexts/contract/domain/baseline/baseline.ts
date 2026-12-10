import { validContractItems, type ContractItem } from '../contract-item/contract-item.ts'
import type { Evidence } from '../evidence/evidence.ts'
export type Baseline = Readonly<{
  title: string
  state: 'active'
  parties: readonly [string, string]
  terms: string
  items: readonly ContractItem[]
  evidence: readonly Evidence[]
}>

export function reviseBaseline(
  baseline: Baseline,
  revisionId: string,
  additions: readonly Omit<ContractItem, 'id'>[],
  reference: Evidence,
): Baseline | undefined {
  if (!validContractItems(additions)) return
  const evidence = baseline.evidence.some(
    (ref) => ref.revisionId === reference.revisionId && ref.fileId === reference.fileId,
  )
    ? baseline.evidence
    : [...baseline.evidence, reference]
  const items = additions.map((item, index) => ({ ...item, id: revisionId + '/' + (index + 1) }))
  return { ...baseline, evidence, items: [...baseline.items, ...items] }
}
