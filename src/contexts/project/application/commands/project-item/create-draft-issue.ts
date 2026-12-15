import { draftTitle } from '../../../domain/project-item/project-item.ts'
import type { CreateDraft, DraftIntent } from '../../ports/out/project-item/create-draft-issue.ts'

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
