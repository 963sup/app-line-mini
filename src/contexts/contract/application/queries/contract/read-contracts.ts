import type { ReadContracts } from '../../ports/out/contract/read-contracts.ts'

export async function readContracts(contractId: string | undefined, read: ReadContracts) {
  if (contractId === undefined) {
    const contracts = await read.list()
    return contracts ? ({ status: 'ok', contracts } as const) : ({ status: 'not-found' } as const)
  }
  const detail = await read.detail(contractId)
  return detail ? ({ status: 'ok', ...detail } as const) : ({ status: 'not-found' } as const)
}
