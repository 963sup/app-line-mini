import { draftContent } from '../../../domain/project-item/project-item.ts'
import type { DraftChange, DraftWriter } from '../../ports/out/project-item/manage-draft.ts'

export async function manageDraft(command: DraftChange, allowed: boolean, write: DraftWriter) {
  if (!allowed) return { status: 'forbidden' } as const
  if (command.action === 'edit') {
    const content = draftContent(command)
    if (!content) return { status: 'conflict' } as const
    command = { ...command, ...content }
  }
  return (await write(command)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
