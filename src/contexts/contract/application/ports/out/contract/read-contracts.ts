import type { Baseline } from '../../../../domain/contract/baseline.ts'

export type ContractSummary = {
  id: string
  version: number
  title: string
  state: Baseline['state']
}
export type ContractVersion = { version: number; baseline: Baseline }
export type ContractIssueTrace = {
  itemId: string
  issueId: string
  issueNumber: number
  title: string
}

/** A contract's revisions and currently readable work links from the same source snapshot. */
type ContractDetail = {
  history: ContractVersion[]
  traces: ContractIssueTrace[]
}

export type ReadContracts = {
  /** An empty list is a readable repository with no contracts. */
  list: () => Promise<ContractSummary[] | undefined>
  /** A missing or unreadable contract has no detail. */
  detail: (contractId: string) => Promise<ContractDetail | undefined>
}
