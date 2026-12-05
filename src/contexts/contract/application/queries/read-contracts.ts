import type { ReadContracts } from '../ports/out/read-contracts.ts'

export async function execute(contractId: string | undefined, read: ReadContracts) {
  if (contractId === undefined) return { status: 'ok', contracts: await read.list() } as const
  const history = await read.history(contractId)
  return history.length
    ? ({ status: 'ok', history, traces: await read.traces(contractId) } as const)
    : ({ status: 'not-found' } as const)
}
