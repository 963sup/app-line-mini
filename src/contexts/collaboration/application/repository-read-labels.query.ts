import type { ReadLabels } from '../ports/outbound/repository-read-labels.out-port.ts'

export async function readLabels(
  read: ReadLabels,
  target?: Parameters<ReadLabels>[0],
  milestone?: string,
) {
  return { status: 'ok', labels: await read(target, milestone) } as const
}
