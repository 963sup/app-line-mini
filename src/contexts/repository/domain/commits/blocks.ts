import { resourceRefKey } from '../../../../core/resource/ref.ts'
import type { ResourceRef } from '../../../../core/resource/ref.ts'
import { parseResourceNumber } from '../../../../core/resource/location.ts'

/** The repository scopes the identity. A link is never an access grant or an evidence record. */
export type BlockReference = ResourceRef<string> & {
  repositoryId: string
  ownerId?: string
  revisionId?: string
}

/** Position identity belongs to the document, separate from its target. */
export type ContentBlock = {
  id: string
  value: string | BlockReference
  /** Issue links belong to this text position. Keep the source repository even across forks. */
  issues?: Array<ResourceRef<'issue'> & { repositoryId: string }>
}

const digest = /^[0-9a-f]{64}$/
const position = /^[A-Za-z0-9_-]{1,64}$/
const documentId = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/
const field = (v: unknown): v is string =>
  typeof v === 'string' &&
  v.length <= 512 &&
  v.trim() === v &&
  v.length > 0 &&
  !/[\p{Cc}\p{Cs}]/u.test(v)

/** Opaque kinds use the same identity envelope. Validate the route-specific coordinates we interpret. */
export function validReference(ref: BlockReference): boolean {
  const { kind, id, repositoryId, ownerId, revisionId } = ref
  if (
    !field(kind) ||
    !/^[a-zA-Z][a-zA-Z0-9_.-]*$/.test(kind) ||
    !field(id) ||
    !field(repositoryId) ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(repositoryId) ||
    (ownerId !== undefined &&
      (!field(ownerId) || /[/?#\\]/.test(ownerId) || ownerId === '.' || ownerId === '..')) ||
    (revisionId !== undefined && !field(revisionId))
  )
    return false
  if (kind === 'file') return digest.test(id) && !!revisionId && digest.test(revisionId)
  if (kind === 'contract') return digest.test(id) && !revisionId
  if (kind === 'issue' || kind === 'discussion' || kind === 'pull')
    return parseResourceNumber(id) !== undefined && !revisionId
  if (kind === 'document') return documentId.test(id) && !revisionId
  if (kind === 'block') {
    const parts = id.split(':')
    return parts.length === 2 && documentId.test(parts[0]) && position.test(parts[1]) && !revisionId
  }
  return true
}

/** Only the old three wire shapes are normalized. Never rewrite stored commits during reads. */
function decode(value: unknown): BlockReference | undefined {
  if (!value || typeof value !== 'object' || !('kind' in value) || !('repositoryId' in value))
    return
  const fields = Object.keys(value)
  const ref = value as Record<string, unknown>
  if ('id' in ref) {
    if (!fields.every((k) => ['kind', 'id', 'repositoryId', 'ownerId', 'revisionId'].includes(k)))
      return
    const next = ref as BlockReference
    return validReference(next) ? next : undefined
  }
  const { kind, repositoryId } = ref
  if (typeof kind !== 'string' || typeof repositoryId !== 'string') return
  const id =
    kind === 'issue'
      ? ref.number
      : kind === 'contract'
        ? ref.contractId
        : kind === 'file'
          ? ref.fileId
          : undefined
  if (typeof id !== 'string' || fields.length !== (kind === 'file' ? 4 : 3)) return
  const next = {
    kind,
    id,
    repositoryId,
    ...(typeof ref.revisionId === 'string' ? { revisionId: ref.revisionId } : {}),
  }
  return validReference(next) ? next : undefined
}

/** Reject ambiguous or lossy JSON before editing. Length is governed at the history boundary. */
export function readBlocks(source: string): Array<ContentBlock> | undefined {
  if (typeof source !== 'string') return
  let rows: unknown
  try {
    rows = JSON.parse(source)
  } catch {
    return
  }
  if (!Array.isArray(rows) || JSON.stringify(rows) !== source) return
  const seen = new Set<string>()
  const result: Array<ContentBlock> = []
  for (const row of rows) {
    if (
      !row ||
      typeof row !== 'object' ||
      Object.keys(row).length !== ('issues' in row ? 3 : 2) ||
      typeof row.id !== 'string' ||
      !position.test(row.id) ||
      seen.has(row.id)
    )
      return
    const value = typeof row.value === 'string' ? row.value : decode(row.value)
    if (value === undefined) return
    if ('issues' in row) {
      if (typeof value !== 'string' || !Array.isArray(row.issues) || !row.issues.length) return
      const targets = new Set<string>()
      for (const ref of row.issues) {
        if (!ref || ref.kind !== 'issue' || Object.keys(ref).length !== 3 || !validReference(ref))
          return
        const key = referenceKey(ref)
        if (targets.has(key)) return
        targets.add(key)
      }
      result.push({ id: row.id, value, issues: row.issues })
    } else result.push({ id: row.id, value })
    seen.add(row.id)
  }
  return result
}

/** Backlinks are derived only from an authorized snapshot. Revision and repository stay in the key. */
export function referenceKey(ref: BlockReference) {
  return JSON.stringify([ref.repositoryId, resourceRefKey(ref), ref.revisionId ?? null])
}
