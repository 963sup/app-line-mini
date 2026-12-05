import {
  registrationFingerprint,
  registerContract,
  type ContractIntent,
} from '../../domain/contract.ts'
import type { ContractWriter } from '../ports/out/write-contract.ts'

export async function execute(intent: ContractIntent, canManage: boolean, write: ContractWriter) {
  if (!canManage) return { status: 'forbidden' } as const
  return write(intent, async (port) => {
    const prior = await port.prior()
    if (prior)
      return prior.fingerprint === registrationFingerprint(intent)
        ? ({ status: 'ok', contractId: prior.contractId, version: prior.version } as const)
        : ({ status: 'conflict' } as const)
    const baseline = registerContract(intent, port.id)
    if (!baseline) return { status: 'invalid' } as const
    if (!(await port.evidenceExists(intent.evidence)))
      return { status: 'invalid-evidence' } as const
    const created = await port.append(port.id, 1, baseline)
    const replay = created ? undefined : await port.prior()
    return created || replay?.fingerprint === registrationFingerprint(intent)
      ? ({ status: 'ok', contractId: port.id, version: 1 } as const)
      : ({ status: 'conflict' } as const)
  })
}
