import type { ViewAction, ViewWriter } from './project-manage-views.out-port.ts'

export async function manageViews(command: ViewAction, allowed: boolean, save: ViewWriter) {
  if (!allowed) return { status: 'forbidden' } as const
  return (await save(command)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
