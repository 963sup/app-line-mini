import type {
  BlockReference,
  ContentBlock,
} from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'

/** The range is in textarea UTF-16 offsets. Leave email and escaped @ signs alone. */
export function mentionAt(value: string, end: number) {
  const prefix = value.slice(0, end)
  const start = prefix.lastIndexOf('@')
  if (start < 0 || (start > 0 && /[A-Za-z0-9_.+@\\-]/.test(prefix[start - 1]))) return
  const query = prefix.slice(start + 1)
  if (/[\s@]/.test(query)) return
  return { start, end, query }
}

type Range = NonNullable<ReturnType<typeof mentionAt>>

/** Keep the first occurrence and both sides of the selection. Never apply a stale range. */
export function insertMention(
  rows: Array<ContentBlock>,
  id: string,
  range: Range,
  target: BlockReference,
) {
  const i = rows.findIndex((row) => row.id === id)
  const text = rows[i]?.value
  if (typeof text !== 'string' || text.slice(range.start, range.end) !== '@' + range.query)
    return rows
  const before = text.slice(0, range.start),
    after = text.slice(range.end)
  const pieces = [
    ...(before || rows[i]?.issues || rows[i]?.labelIds ? [before] : []),
    target,
    ...(after ? [after] : []),
  ]
  return [
    ...rows.slice(0, i),
    ...pieces.map((value, n) => (n ? { id: crypto.randomUUID(), value } : { ...rows[i], value })),
    ...rows.slice(i + 1),
  ]
}
