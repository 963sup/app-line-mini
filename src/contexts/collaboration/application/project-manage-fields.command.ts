import type { FieldAction, FieldWriter } from './project-manage-fields.out-port.ts'

export async function manageFields(command: FieldAction, allowed: boolean, save: FieldWriter) {
  if (!allowed) return { status: 'forbidden' } as const
  return (await save(command)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
