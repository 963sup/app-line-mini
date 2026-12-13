import * as v from 'valibot'
import type { CursorContinuation } from '../../../../../core/query/cursor.ts'
import type { GlobalResource, ResourcePageInput } from '../../../contracts/index.ts'
import type { SearchSources } from '../../ports/out/search/search-resources.ts'

type ContentRow = { id: string; number: number; title: string; closed: boolean; withdrawn?: true }
type Sources = Pick<SearchSources, 'memberships' | 'directlyGrantedRepositories'> & {
  repositories(
    ownerId: string,
    subject: string,
    page: { after?: string; inclusive?: boolean; limit: number },
  ): Promise<{ id: string; name: string }[]>
  projects(
    ownerId: string,
    subject: string,
    page: { after?: string; limit: number },
  ): Promise<{ id: string; title: string; number: number }[]>
  content(input: {
    kind: 'issue' | 'discussion'
    subject: string
    ownerId: string
    repositoryId: string
    assigned: boolean
    after: string | undefined
    limit: number
  }): Promise<ContentRow[]>
  onUnavailable(error: unknown): void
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
  items: GlobalResource[]
  coverage: 'complete' | 'continuing' | 'unavailable'
}

/** Traverse owner and repository IDs in order, reading detail only for the current repository. */
export async function listGlobalResources(input: ResourcePageInput, sources: Sources) {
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
  const items: GlobalResource[] = []
  const page = (coverage: ResourcePage['coverage']): ResourcePage => ({
    status: 'ok',
    items,
    coverage,
    nextCursor: coverage === 'complete' ? null : JSON.stringify([binding, position]),
  })
  let remaining = readBudget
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
              ...direct.map(({ ownerId }) => ownerId),
            ],
      ),
    ].sort()
    for (const owner of owners) {
      if (owner < position.owner) continue
      if (owner !== position.owner) position = { owner }
      if (remaining-- <= 0 || items.length === size) return page('continuing')
      const limit = size - items.length
      if (kind === 'project') {
        const projects = await sources.projects(owner, subject, {
          after: position.after,
          limit: limit + 1,
        })
        for (const { id, title, number } of projects.slice(0, limit)) {
          items.push({ kind, id, title, number, ownerId: owner })
          position = { owner, after: id }
        }
        if (projects.length > limit) return page('continuing')
        continue
      }
      const directoryLimit = kind === 'repository' ? limit : remaining
      if (!directoryLimit) return page('continuing')
      const directory = await sources.repositories(owner, subject, {
        after: kind === 'repository' ? position.after : position.repository,
        inclusive: kind !== 'repository' && position.after !== undefined,
        limit: directoryLimit + 1,
      })
      for (const { id, name } of directory.slice(0, directoryLimit)) {
        if (kind === 'repository') {
          items.push({ kind, id, title: name, ownerId: owner })
          position = { owner, after: id }
        } else {
          const after = position.repository === id ? position.after : undefined
          if (remaining-- <= 0 || items.length === size) return page('continuing')
          const limit = size - items.length
          const rows = await sources.content({
            kind,
            subject,
            ownerId: owner,
            repositoryId: id,
            after,
            assigned: !!assigned,
            limit: limit + 1,
          })
          const scanned = rows.slice(0, limit)
          items.push(
            ...scanned
              .filter((row) => !row.withdrawn && (!state || row.closed === (state === 'closed')))
              .map((row) => ({
                ...row,
                kind,
                ownerId: owner,
                repositoryId: id,
                repositoryName: name,
              })),
          )
          // Advance over examined source rows even when the filter matches none.
          position =
            rows.length > limit
              ? { owner, repository: id, after: scanned[scanned.length - 1].id }
              : { owner, repository: id }
          if (rows.length > limit) return page('continuing')
        }
      }
      if (directory.length > directoryLimit) return page('continuing')
    }
    return page('complete')
  } catch (error) {
    sources.onUnavailable(error)
    return page('unavailable')
  }
}
