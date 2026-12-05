import type { Baseline, ContractIntent, Evidence } from '../../../domain/contract.ts'

export type ContractWrite = {
  id: string
  prior: () => Promise<{ contractId: string; version: number; fingerprint: string } | undefined>
  evidenceExists: (evidence: Evidence) => Promise<boolean>
  append: (contractId: string, version: number, baseline: Baseline) => Promise<boolean>
}

export type ContractWriter = <T>(
  intent: ContractIntent,
  work: (port: ContractWrite) => Promise<T>,
) => Promise<T>
