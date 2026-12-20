import { hashKey } from '@tanstack/react-query'
import type { Issue } from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'

/** Only recorded facts. Source namespaces are distinct; missing timestamps sort last.
 * Conflicting duplicates cannot be silently interpreted as another event. */
export function timelineRows(issue: Pick<Issue, 'comments' | 'timelineEvents'>) {
  const rows = [
    ...(issue.comments ?? []).map((comment) => ({
      kind: 'comment' as const,
      id: comment.id,
      at: comment.createdAt,
      actorId: comment.authorId,
      body: comment.body,
      comment,
    })),
    ...(issue.timelineEvents ?? []).map((event) => ({
      kind: 'event' as const,
      id: event.id,
      at: event.occurredAt,
      actorId: event.actorId,
      event,
    })),
  ]
  const unique = new Map<string, (typeof rows)[number]>()
  for (const row of rows) {
    const key = row.kind + ':' + row.id
    const previous = unique.get(key)
    if (previous && hashKey([row]) !== hashKey([previous]))
      throw new Error('Conflicting timeline records')
    unique.set(key, row)
  }
  return [...unique.values()].sort(
    (a, b) =>
      (a.at ?? Infinity) - (b.at ?? Infinity) || compare(a.kind, b.kind) || compare(a.id, b.id),
  )
}
function compare(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0
}
