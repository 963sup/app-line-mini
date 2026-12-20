import { resourceRefKey } from '../../../core/resource/resource-ref.core.ts'
import type { ResourceRef } from '../../../core/resource/resource-ref.core.ts'
import { parseResourceNumber } from '../../../core/resource/resource-location.core.ts'

/** The repository scopes the identity. A link is never an access grant or an evidence record. */
export type BlockReference = ResourceRef<string> &
  Readonly<{
    repositoryId: string
    ownerId?: string
    revisionId?: string
  }>

/** Position identity belongs to the document, separate from its target. */
export type ContentBlock = Readonly<{
  id: string
  value: string | BlockReference
  /** Resolve only against live labels in the viewing repository. */
  labelIds?: Array<string>
  /** User-declared grouping, never proof of access or of a live template. */
  copyOrigin?: { templateKey: string; labelId: string }
  /** Issue links belong to this text position. Keep the source repository even across forks. */
  issues?: Array<ResourceRef<'issue'> & { repositoryId: string }>
}>

const digest = /^[0-9a-f]{64}$/
const position = /^[A-Za-z0-9_-]{1,64}$/
const documentId = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/
const isValidReferenceField = (v: unknown): v is string =>
  typeof v === 'string' &&
  v.length <= 512 &&
  v.trim() === v &&
  v.length > 0 &&
  !/[\p{Cc}\p{Cs}]/u.test(v)

/** Opaque kinds use the same identity envelope. Validate the route-specific coordinates we interpret. */
export function isValidBlockReference(ref: {
  [K in keyof BlockReference]: unknown
}): ref is BlockReference {
  const { kind, id, repositoryId, ownerId, revisionId } = ref
  if (
    !isValidReferenceField(kind) ||
    !/^[a-zA-Z][a-zA-Z0-9_.-]*$/.test(kind) ||
    !isValidReferenceField(id) ||
    !isValidReferenceField(repositoryId) ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(repositoryId) ||
    (ownerId !== undefined &&
      (!isValidReferenceField(ownerId) ||
        /[/?#\\]/.test(ownerId) ||
        ownerId === '.' ||
        ownerId === '..')) ||
    (revisionId !== undefined && !isValidReferenceField(revisionId))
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
function decodeBlockReference(value: unknown): BlockReference | undefined {
  if (!value || typeof value !== 'object' || !('kind' in value) || !('repositoryId' in value))
    return
  const fields = Object.keys(value)
  const ref = value as Record<string, unknown>
  if ('id' in value) {
    if (!fields.every((k) => ['kind', 'id', 'repositoryId', 'ownerId', 'revisionId'].includes(k)))
      return
    return isValidBlockReference(value) ? value : undefined
  }
  const { kind, repositoryId } = ref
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
  return isValidBlockReference(next) ? next : undefined
}

/** Reject ambiguous or lossy JSON before editing. Length is governed at the history boundary. */
export function readBlockDocument(
  source: string,
): { rows: Array<ContentBlock>; labelIds: Array<string> } | undefined {
  if (typeof source !== 'string') return
  let rows: unknown
  try {
    rows = JSON.parse(source)
  } catch {
    return
  }
  if (JSON.stringify(rows) !== source) return
  let labelIds: Array<string> = []
  if (!Array.isArray(rows)) {
    if (
      !rows ||
      typeof rows !== 'object' ||
      Object.keys(rows).length !== 2 ||
      !('labelIds' in rows) ||
      !isValidLabelIdList(rows.labelIds) ||
      !('rows' in rows)
    )
      return
    labelIds = rows.labelIds
    rows = rows.rows
  }
  if (!Array.isArray(rows)) return
  const seen = new Set<string>()
  const result: Array<ContentBlock> = []
  for (const row of rows) {
    if (
      !row ||
      typeof row !== 'object' ||
      Object.keys(row).some(
        (key) => !['id', 'value', 'issues', 'labelIds', 'copyOrigin'].includes(key),
      ) ||
      typeof row.id !== 'string' ||
      !position.test(row.id) ||
      seen.has(row.id)
    )
      return
    const value = typeof row.value === 'string' ? row.value : decodeBlockReference(row.value)
    if (value === undefined) return
    let block: ContentBlock = { id: row.id, value }
    if ('labelIds' in row) {
      if (typeof value !== 'string' || !isValidLabelIdList(row.labelIds)) return
      block = { ...block, labelIds: row.labelIds }
    }
    if ('copyOrigin' in row) {
      const origin = row.copyOrigin
      if (
        typeof value !== 'string' ||
        !origin ||
        typeof origin !== 'object' ||
        Object.keys(origin).length !== 2 ||
        typeof origin.templateKey !== 'string' ||
        !isValidLabelIdList([origin.labelId])
      )
        return
      const parts = origin.templateKey.split(':')
      if (parts.length !== 2 || !documentId.test(parts[0]) || !position.test(parts[1])) return
      block = { ...block, copyOrigin: { templateKey: origin.templateKey, labelId: origin.labelId } }
    }
    if ('issues' in row) {
      if (typeof value !== 'string' || !Array.isArray(row.issues) || !row.issues.length) return
      const targets = new Set<string>()
      for (const ref of row.issues) {
        if (
          !ref ||
          ref.kind !== 'issue' ||
          Object.keys(ref).length !== 3 ||
          !isValidBlockReference(ref)
        )
          return
        const key = referenceKey(ref)
        if (targets.has(key)) return
        targets.add(key)
      }
      block = { ...block, issues: row.issues }
    }
    result.push(block)
    seen.add(row.id)
  }
  return { rows: result, labelIds }
}

function isValidLabelIdList(ids: unknown): ids is Array<string> {
  return (
    Array.isArray(ids) &&
    ids.length > 0 &&
    new Set(ids).size === ids.length &&
    ids.every(
      (id) => typeof id === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id),
    )
  )
}

/** Row-only consumers never serialize this projection back to a document. */
export function readBlocks(source: string) {
  return readBlockDocument(source)?.rows
}

/** Backlinks are derived only from an authorized snapshot. Revision and repository stay in the key. */
export function referenceKey(ref: BlockReference) {
  return JSON.stringify([ref.repositoryId, resourceRefKey(ref), ref.revisionId ?? null])
}

/** Copy explicit text selections in document order. Each occurrence has its own future work. */
export function draftLabelCopies(
  templateDocumentId: string,
  rows: ReadonlyArray<ContentBlock>,
  selected: ReadonlySet<string>,
  labelIds: ReadonlyArray<string>,
  nextId: () => string,
): Array<ContentBlock> {
  const text = rows.flatMap((row) =>
    selected.has(row.id) && typeof row.value === 'string' && row.value.trim()
      ? [
          {
            value: row.value,
            templateKey: row.copyOrigin?.templateKey ?? templateDocumentId + ':' + row.id,
          },
        ]
      : [],
  )
  return [...new Set(labelIds)].flatMap((id) =>
    text.map(({ value, templateKey }) => ({
      id: nextId(),
      value,
      labelIds: [id],
      copyOrigin: { templateKey, labelId: id },
    })),
  )
}
