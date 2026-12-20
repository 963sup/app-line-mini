import { draftTitle } from '../domain/project-planning-project-item.entity.ts'
import type {
  CreateDraft,
  DraftIntent,
} from '../ports/outbound/project-create-draft-issue.out-port.ts'

export async function createDraftIssue(
  intent: DraftIntent,
  canManage: boolean,
  create: CreateDraft,
) {
  if (!canManage) return { status: 'forbidden' } as const
  const title = draftTitle(intent.title)
  if (!title) return { status: 'invalid' } as const
  const itemId = await create({ ...intent, title })
  return itemId ? ({ status: 'ok', itemId } as const) : ({ status: 'conflict' } as const)
}
