import type { Commit } from './repository-version-control-commit.entity.ts'
import { isValidBranchName } from './repository-version-control-branch.entity.ts'

/** A lightweight named version marker; the referenced commit remains immutable. */
export type Tag = Readonly<{ name: string; commitId: string; createdBy: string; createdAt: number }>

export function createTag(
  name: string,
  commit: Commit,
  actorId: string,
  at: number,
): Tag | undefined {
  if (!isValidBranchName(name) || !actorId.trim() || !Number.isSafeInteger(at) || at < 0) return
  return Object.freeze({ name, commitId: commit.id, createdBy: actorId, createdAt: at })
}
