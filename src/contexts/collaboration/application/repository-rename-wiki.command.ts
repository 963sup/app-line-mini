import type { PathChange, RenameWiki } from '../ports/outbound/repository-rename-wiki.out-port.ts'

export async function renameWiki(allowed: boolean, change: PathChange, rename: RenameWiki) {
  if (!allowed) return { status: 'forbidden' } as const
  if (change.slug === change.newSlug) return { status: 'invalid' } as const
  return (await rename(change)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
