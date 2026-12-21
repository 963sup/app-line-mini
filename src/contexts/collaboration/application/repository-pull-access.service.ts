import { currentDecisions } from '../domain/repository-review.policy.ts'
import type { StoredPull } from '../domain/repository-version-state.aggregate.ts'
import type { VersionAccess, VersionReader } from '../ports/outbound/repository-store.out-port.ts'

/** A source owner must still authorize an independent copy when the target accepts a cross-repository pull. */
export async function pullSource(
  reader: Pick<VersionReader, 'access' | 'state'>,
  subject: string,
  base: VersionAccess,
  stored: StoredPull,
) {
  const { request } = stored
  const access = await reader.access(request.head.repositoryId, subject)
  if (!access?.canRead) return
  if (
    base.ownerId !== stored.baseOwnerId ||
    base.ownerGeneration !== stored.baseGeneration ||
    access.ownerId !== stored.headOwnerId ||
    access.ownerGeneration !== stored.headGeneration
  )
    return
  const state = await reader.state(request.head.repositoryId)
  if (!state) return
  const approved =
    request.head.repositoryId === request.base.repositoryId ||
    (await reader.access(request.head.repositoryId, request.authorId))?.owner === true
  return { state, approved }
}

/** Evaluate the exact same review policy in a source transaction and the read projection. */
export async function permitsProtectedPull(
  reader: Pick<VersionReader, 'access'>,
  request: StoredPull['request'],
) {
  const decisions = await Promise.all(
    currentDecisions(request).map(async (review) => ({
      review,
      allowed:
        (await reader.access(request.base.repositoryId, review.actorId))?.canWrite &&
        (await reader.access(request.head.repositoryId, review.actorId))?.canRead,
    })),
  )
  return (
    decisions.some(({ review, allowed }) => allowed && review.verdict === 'approved') &&
    !decisions.some(({ review, allowed }) => allowed && review.verdict === 'changes-requested')
  )
}
