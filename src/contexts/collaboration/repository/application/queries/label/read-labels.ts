import type { ReadLabels } from '../../ports/out/label/read-labels.ts'

export async function readLabels(read: ReadLabels, target?: Parameters<ReadLabels>[0]) {
  return { status: 'ok', labels: await read(target) } as const
}
