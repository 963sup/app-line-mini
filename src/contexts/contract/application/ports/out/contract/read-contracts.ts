import type { Baseline } from '../../../../domain/baseline/baseline.ts'

export type ContractSummary = {
  id: string
  version: number
  title: string
  state: Baseline['state']
}
export type ContractVersion = { version: number; baseline: Baseline }
export type ReadContracts = {
  traces: (
    contractId: string,
  ) => Promise<{ itemId: string; issueId: string; issueNumber: number; title: string }[]>
  list: () => Promise<ContractSummary[]>
  history: (contractId: string) => Promise<ContractVersion[]>
}
