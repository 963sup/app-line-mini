import { embedding, similarity } from '../../../../domain/intangible/conversation/embedding.ts'
import { searchableSource } from '../../../../domain/intangible/conversation/media-evidence.ts'
import type { ConversationEvidenceStore } from '../../../ports/out/intangible/conversation/evidence-store.ts'
import type { ConversationEvidence } from '../../../../domain/intangible/conversation/evidence.ts'

const words = new Intl.Segmenter('zh-TW', { granularity: 'word' })
const normalize = (text: string) => text.normalize('NFKC').toLowerCase().trim()

/** Exact phrases precede token overlap. Stable position breaks ties without exposing scores. */
export function rankEvidence(
  rows: Array<ConversationEvidence>,
  query: string,
  limit: number,
  policy: Parameters<typeof searchableSource>[1] = {},
) {
  const phrase = normalize(query)
  const vector = embedding(phrase)
  const latest = /最新|目前|現在|最近|現況|當前/u.test(phrase)
  const newest = rows.reduce((max, row) => ('at' in row ? Math.max(max, row.at) : max), 0)
  const tokens = [
    ...new Set([...words.segment(phrase)].filter((w) => w.isWordLike).map((w) => w.segment)),
  ]
  if (!tokens.length) return []
  return rows
    .flatMap((row) => searchableSource(row, policy) ?? [])
    .map((row) => {
      const text = normalize(row.text)
      const score = text.includes(phrase)
        ? tokens.length + 1
        : tokens.filter((token) => text.includes(token)).length
      const age = Math.max(0, newest - row.at) / 86400000
      return {
        row,
        score:
          (score + 0.75 * similarity(vector, embedding(text))) *
          (latest ? 0.25 + 0.75 * 2 ** (-age / 7) : 0.9 + 0.1 * 2 ** (-age / 60)),
      }
    })
    .filter((hit) => hit.score > 0)
    .sort((x, y) => y.score - x.score || y.row.at - x.row.at || y.row.position - x.row.position)
    .slice(0, limit)
    .map((hit) => hit.row)
}

/** The caller owns authorization and the read snapshot. One lookahead detects incomplete coverage. */
export async function searchEvidence(
  store: Pick<ConversationEvidenceStore, 'page' | 'lookup'>,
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
  return { matches: rankEvidence(rows, query, Math.min(limit, 10), policy), truncated }
}

export function fuse(a: Array<string>, b: Array<string>) {
  const scores = new Map<string, number>()
  for (const list of [a, b])
    for (const [i, id] of list.entries()) scores.set(id, (scores.get(id) ?? 0) + 1 / (61 + i))
  return [...scores]
    .sort((x, y) => y[1] - x[1])
    .slice(0, 10)
    .map(([id]) => id)
}
