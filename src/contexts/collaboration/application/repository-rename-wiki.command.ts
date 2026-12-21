import { commitAuthorized } from '../../../core/operation/operation-authorized-write.core.ts'
import type { PathChange, RenameWiki } from '../ports/outbound/repository-rename-wiki.out-port.ts'

export async function renameWiki(allowed: boolean, change: PathChange, rename: RenameWiki) {
  if (allowed && change.slug === change.newSlug) return { status: 'invalid' } as const
  return commitAuthorized(change, allowed, rename)
}
