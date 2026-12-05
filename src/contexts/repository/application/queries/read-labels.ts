import type { ReadLabels } from '../ports/out/read-labels.ts'
export async function execute(read: ReadLabels, target?: Parameters<ReadLabels>[0]) {
  return { status: 'ok', labels: await read(target) } as const
}
