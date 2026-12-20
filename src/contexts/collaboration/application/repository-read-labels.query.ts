import type { ReadLabels } from './repository-read-labels.out-port.ts'

export async function readLabels(read: ReadLabels, target?: Parameters<ReadLabels>[0]) {
  return { status: 'ok', labels: await read(target) } as const
}
