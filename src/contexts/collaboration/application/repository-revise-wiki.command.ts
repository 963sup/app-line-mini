import type {
  SaveWikiRevision,
  WikiEdit,
} from '../ports/outbound/repository-revise-wiki.out-port.ts'

export async function reviseWiki(canManage: boolean, edit: WikiEdit, save: SaveWikiRevision) {
  if (!canManage) return { status: 'forbidden' } as const
  return (await save(edit)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
