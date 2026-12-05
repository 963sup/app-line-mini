import type { PathChange, RenameWiki } from '../ports/out/rename-wiki.ts'
export async function execute(allowed: boolean, change: PathChange, rename: RenameWiki) {
  if (!allowed) return { status: 'forbidden' } as const
  if (change.slug === change.newSlug) return { status: 'invalid' } as const
  return (await rename(change)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
