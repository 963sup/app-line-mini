import { governedAccountKind } from '../../../domain/relationship/governance-namespace.ts'
import * as v from 'valibot'
import type { CursorContinuation } from '../../../../../core/query/cursor.ts'
import type { GlobalResource, ResourcePageInput } from '../../../contracts/index.ts'

/** Each yielded batch commits only the scanned prefix, even if the next read fails. */
type Scan = (
  window: Readonly<Position & { limit: number; contentReads: number }>,
) => AsyncIterable<{
  rows: Array<GlobalResource>
  cursor: { repository?: string; after?: string }
  more: boolean
  contentReads: number
}>

type Sources = {
  memberships: (subject: string) => Promise<Array<{ id: string }>>
  directlyGrantedRepositories: (subject: string) => Promise<Array<{ ownerId: string }>>
  scan:
    | Scan
    | {
        projects: Scan
        repository: (
          kind: Exclude<ResourcePageInput['kind'], 'project'>,
          window: Parameters<Scan>[0],
        ) => ReturnType<Scan>
      }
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

  // A pre-bound scanner is also a valid port. Mixed directories route only to the selected source.
  const scanners = sources.scan
  const scan: Scan =
    typeof scanners === 'function'
      ? scanners
      : kind === 'project'
        ? scanners.projects
        : (window) => scanners.repository(kind, window)
  const items: Array<GlobalResource> = []
  let remaining = readBudget
  const page = (coverage: ResourcePage['coverage']): ResourcePage => ({
    status: 'ok',
    items,
    coverage,
    nextCursor: coverage === 'complete' ? null : JSON.stringify([binding, position]),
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
              ...memberships
                .filter(({ id }) => governedAccountKind(id) === 'Organization')
                .map(({ id }) => id),
              ...direct.map(({ ownerId: itemOwnerId }) => itemOwnerId),
            ],
      ),
    ].sort()
    for (const owner of owners) {
      if (owner < position.owner) continue
      if (owner !== position.owner) position = { owner }
      const content = kind === 'issue' || kind === 'discussion'
      if (remaining < (content ? 2 : 1) || items.length === size) return page('continuing')
      remaining--
      let more = false
      for await (const batch of scan({
        ...position,
        limit: size - items.length,
        contentReads: remaining,
      })) {
        items.push(...batch.rows)
        position = { owner, ...batch.cursor }
        remaining -= batch.contentReads
        more = batch.more
      }
      if (more) return page('continuing')
    }
    return page('complete')
  } catch (error) {
    sources.onUnavailable(error)
    return page('unavailable')
  }
}
