import type { Commit } from '../commits/commit.ts'
import { validBranchName } from '../branches/branch.ts'

/** A lightweight named version marker; the referenced commit remains immutable. */
export type Tag = Readonly<{ name: string; commitId: string; createdBy: string; createdAt: number }>

export function createTag(
  name: string,
  commit: Commit,
  actorId: string,
  at: number,
): Tag | undefined {
  if (!validBranchName(name) || !actorId.trim() || !Number.isSafeInteger(at) || at < 0) return
  return Object.freeze({ name, commitId: commit.id, createdBy: actorId, createdAt: at })
}
