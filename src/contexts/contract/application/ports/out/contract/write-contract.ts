import type { Baseline } from '../../../../domain/contract/baseline.ts'
import type { ContractWriteIntent } from '../../../../domain/contract/contract.ts'
import type { Evidence } from '../../../../domain/contract/evidence.ts'

export type ContractWrite = {
  id: string
  current: (contractId: string) => Promise<{ version: number; baseline: Baseline } | undefined>
  prior: () => Promise<{ contractId: string; version: number; fingerprint: string } | undefined>
  evidenceExists: (evidence: Evidence) => Promise<boolean>
  append: (contractId: string, version: number, baseline: Baseline) => Promise<boolean>
}

export type ContractWriter = <T>(
  intent: ContractWriteIntent,
  work: (port: ContractWrite) => Promise<T>,
) => Promise<T>
