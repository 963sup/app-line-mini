import type { SaveLabel, LabelWrite } from '../ports/out/manage-labels.ts'
export async function execute(canManage: boolean, command: LabelWrite, save: SaveLabel) {
  if (!canManage) return { status: 'forbidden' } as const
  return (await save(command)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
