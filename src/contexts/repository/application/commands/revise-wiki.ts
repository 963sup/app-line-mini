import type { SaveWikiRevision, WikiEdit } from '../ports/out/revise-wiki.ts'
export async function execute(canManage: boolean, edit: WikiEdit, save: SaveWikiRevision) {
  if (!canManage) return { status: 'forbidden' } as const
  return (await save(edit)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
