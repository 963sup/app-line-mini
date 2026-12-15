import * as v from 'valibot'
import type { CursorContinuation } from '../../../../../core/query/cursor.ts'
import type { DirectoryScan, GlobalResource, ResourcePageInput } from '../../../contracts/index.ts'

type Sources = {
  memberships: (subject: string) => Promise<Array<{ id: string }>>
  directlyGrantedRepositories: (subject: string) => Promise<Array<{ ownerId: string }>>
  /** Return true when the current owner has another page. Keep progress on partial failure. */
  scan: (progress: DirectoryScan) => Promise<boolean>
  onUnavailable: (error: unknown) => void
}
const documentId = v.pipe(v.string(), v.nonEmpty(), v.regex(/^[^/]+$/))
const positionSchema = v.object({
  owner: v.string(),
  repository: v.optional(documentId),
  after: v.optional(documentId),
})
type Position = v.InferOutput<typeof positionSchema>
const envelope = v.tuple([v.string(), positionSchema])
const size = 20
const readBudget = 8

type ResourcePage = CursorContinuation<string> & {
  status: 'ok'
  items: Array<GlobalResource>
  coverage: 'complete' | 'continuing' | 'unavailable'
}

/** Resume the authorized Owner directory within a single page budget. */
export async function listDirectoryPage(input: ResourcePageInput, sources: Sources) {
  const { subject, ownerId, kind, assigned, state, cursor } = input
  if (assigned && kind !== 'issue') return { status: 'invalid' } as const
  if (state && kind !== 'issue' && kind !== 'discussion') return { status: 'invalid' } as const
  const binding = JSON.stringify([2, subject, ownerId ?? null, kind, !!assigned, state ?? null])
  let position: Position = { owner: ownerId ?? '' }
  if (cursor !== undefined) {
    try {
      const [key, decoded] = v.parse(envelope, JSON.parse(cursor))
      if (key !== binding || (ownerId !== undefined && decoded.owner !== ownerId))
        return { status: 'invalid' } as const
      position = decoded
    } catch {
      return { status: 'invalid' } as const
    }
  }

  const progress: DirectoryScan = { position, items: [], remaining: readBudget, size }
  const page = (coverage: ResourcePage['coverage']): ResourcePage => ({
    status: 'ok',
    items: progress.items,
    coverage,
    nextCursor: coverage === 'complete' ? null : JSON.stringify([binding, progress.position]),
  })
  try {
    const [memberships, direct] = await Promise.all([
      ownerId ? [] : sources.memberships(subject),
      ownerId || kind === 'project' ? [] : sources.directlyGrantedRepositories(subject),
    ])
    const owners = [
      ...new Set(
        ownerId
          ? [ownerId]
          : [
              subject,
              ...memberships.filter(({ id }) => id.startsWith('organization:')).map(({ id }) => id),
              ...direct.map(({ ownerId: itemOwnerId }) => itemOwnerId),
            ],
      ),
    ].sort()
    for (const owner of owners) {
      if (owner < progress.position.owner) continue
      if (owner !== progress.position.owner) progress.position = { owner }
      if (progress.remaining-- <= 0 || progress.items.length === size) return page('continuing')
      if (await sources.scan(progress)) return page('continuing')
    }
    return page('complete')
  } catch (error) {
    sources.onUnavailable(error)
    return page('unavailable')
  }
}
