import type { DraftIntent, CreateDraft } from '../ports/out/create-draft-issue.ts'
export async function execute(intent: DraftIntent, canManage: boolean, create: CreateDraft) {
  if (!canManage) return { status: 'forbidden' } as const
  const title = intent.title.trim()
  if (!title || title.length > 512) return { status: 'invalid' } as const
  const itemId = await create({ ...intent, title })
  return itemId ? ({ status: 'ok', itemId } as const) : ({ status: 'conflict' } as const)
}
