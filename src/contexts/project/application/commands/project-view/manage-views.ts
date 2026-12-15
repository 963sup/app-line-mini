import type { ViewAction, ViewWriter } from '../../ports/out/project-view/manage-views.ts'

export async function manageViews(command: ViewAction, allowed: boolean, save: ViewWriter) {
  if (!allowed) return { status: 'forbidden' } as const
  return (await save(command)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
