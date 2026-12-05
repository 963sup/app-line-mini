import {
  registrationFingerprint,
  registerContract,
  type ContractWriteIntent,
} from '../../domain/contract.ts'
import type { ContractWriter } from '../ports/out/write-contract.ts'

export async function execute(intent: ContractWriteIntent, canManage: boolean, write: ContractWriter) {
  if (!canManage) return { status: 'forbidden' } as const
  return write(intent, async (port) => {
    const prior = await port.prior()
    if (prior)
      return prior.fingerprint === registrationFingerprint(intent)
        ? ({ status: 'ok', contractId: prior.contractId, version: prior.version } as const)
        : ({ status: 'conflict' } as const)
    if ('contractId' in intent) {
      const current = await port.current(intent.contractId)
      if (!current) return { status: 'not-found' } as const
      if (current.version !== intent.expectedVersion) return { status: 'conflict' } as const
      if (!(await port.evidenceExists(intent.evidence))) return { status: 'invalid-evidence' } as const
      const baseline = current.baseline
      const evidence = baseline.evidence.some(ref => ref.revisionId === intent.evidence.revisionId && ref.documentId === intent.evidence.documentId)
        ? baseline.evidence : [...baseline.evidence, intent.evidence]
      const items = intent.items.map((item, index) => ({ ...item, id: port.id + '/' + (index + 1) }))
      const version = current.version + 1
      const appended = await port.append(intent.contractId, version, { ...baseline, evidence, items: [...baseline.items, ...items] })
      return appended ? { status: 'ok', contractId: intent.contractId, version } as const : { status: 'conflict' } as const
    }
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
