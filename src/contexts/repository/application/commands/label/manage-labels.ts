import type { LabelWrite, SaveLabel } from '../../ports/out/label/manage-labels.ts'

export async function manageLabels(canManage: boolean, command: LabelWrite, save: SaveLabel) {
  if (!canManage) return { status: 'forbidden' } as const
  return (await save(command)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
