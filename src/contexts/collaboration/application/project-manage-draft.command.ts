import { commitAuthorized } from '../../../core/operation/operation-authorized-write.core.ts'
import { draftContent } from '../domain/project-planning-project-item.entity.ts'
import type { DraftChange, DraftWriter } from '../ports/outbound/project-manage-draft.out-port.ts'

export async function manageDraft(command: DraftChange, allowed: boolean, write: DraftWriter) {
  if (allowed && command.action === 'edit') {
    const content = draftContent(command)
    if (!content) return { status: 'conflict' } as const
    command = { ...command, ...content }
  }
  return commitAuthorized(command, allowed, write)
}
