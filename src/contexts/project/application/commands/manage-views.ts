import type { ViewWriter, ViewAction } from '../ports/out/manage-views.ts'
export async function execute(command: ViewAction, allowed: boolean, save: ViewWriter) {
  if (!allowed) return { status: 'forbidden' } as const
  return (await save(command)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
