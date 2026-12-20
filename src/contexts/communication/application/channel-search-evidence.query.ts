import { rankEvidence } from '../domain/channel-conversation-ranking.service.ts'
import type { searchableSource } from '../domain/channel-conversation-media-evidence.vo.ts'
import type { ConversationEvidenceStore } from '../ports/outbound/channel-evidence-store.out-port.ts'
import type { ConversationEvidence } from '../domain/channel-conversation-evidence.service.ts'

/** The caller owns authorization and the read snapshot. One lookahead detects incomplete coverage. */
export async function searchEvidence(
  store: Pick<ConversationEvidenceStore, 'page' | 'lookup' | 'similarityFor'>,
  policyId: string,
  query: string,
  limit = 10,
  policy: Parameters<typeof searchableSource>[1] = {},
) {
  const rows: Array<ConversationEvidence> = []
  let before: number | undefined
  while (rows.length < 300) {
    const page = await store.page(policyId, before, 50)
    rows.push(...page)
    const last = page.at(-1)
    if (!last || !('position' in last) || page.length < 50) break
    before = last.position
  }
  const truncated = rows.length === 300 && (await store.page(policyId, before, 1)).length > 0
  if (truncated && store.lookup) {
    const seen = new Set(rows.map((row) => row.id))
    let after: string | undefined
    for (let page = 0; page < 3; page++) {
      const hits = await store.lookup(policyId, query, after)
      for (const row of hits)
        if (!seen.has(row.id)) {
          seen.add(row.id)
          rows.push(row)
        }
      if (hits.length < 60) break
      after = hits.at(-1)?.id
    }
  }
  return {
    matches: rankEvidence(store.similarityFor, rows, query, Math.min(limit, 10), policy),
    truncated,
  }
}
