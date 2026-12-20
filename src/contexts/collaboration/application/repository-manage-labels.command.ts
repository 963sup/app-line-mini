import type { LabelWrite, SaveLabel } from './repository-manage-labels.out-port.ts'

export async function manageLabels(canManage: boolean, command: LabelWrite, save: SaveLabel) {
  if (!canManage) return { status: 'forbidden' } as const
  return (await save(command)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
