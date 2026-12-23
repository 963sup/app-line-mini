import { directoryOwners, governedAccountKind } from '../contracts/organization-public.api.ts'
import * as v from 'valibot'
import type { CursorContinuation } from '../../../core/query/query-cursor.core.ts'
import type { GlobalResource, ResourcePageInput } from '../contracts/iam-public.api.ts'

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
  enterpriseOrganizations?: (subject: string, id: string) => Promise<Array<string>>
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
  const enterprise = ownerId && governedAccountKind(ownerId) === 'Enterprise' ? ownerId : undefined
  let position: Position = { owner: enterprise ? '' : (ownerId ?? '') }
  if (cursor !== undefined) {
    try {
      const [key, decoded] = v.parse(envelope, JSON.parse(cursor))
      if (key !== binding || (!enterprise && ownerId !== undefined && decoded.owner !== ownerId))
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
    const owners = enterprise
      ? new Set((await sources.enterpriseOrganizations?.(subject, enterprise)) ?? [])
      : directoryOwners(subject, ownerId, memberships).owners
    for (const grant of direct) owners.add(grant.ownerId)
    for (const owner of [...owners].sort()) {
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
