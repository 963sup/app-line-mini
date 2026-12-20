import { searchableSource } from './channel-conversation-media-evidence.vo.ts'
import type { ConversationEvidence } from './channel-conversation-evidence.service.ts'

const words = new Intl.Segmenter('zh-TW', { granularity: 'word' })
const normalize = (text: string) => text.normalize('NFKC').toLowerCase().trim()

/** Exact phrases precede token overlap. Stable position breaks ties without exposing scores. */
export function rankEvidence(
  similarityFor: (query: string) => (text: string) => number,
  rows: Array<ConversationEvidence>,
  query: string,
  limit: number,
  policy: Parameters<typeof searchableSource>[1] = {},
) {
  const phrase = normalize(query)
  const similarity = similarityFor(phrase)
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
          (score + 0.75 * similarity(text)) *
          (latest ? 0.25 + 0.75 * 2 ** (-age / 7) : 0.9 + 0.1 * 2 ** (-age / 60)),
      }
    })
    .filter((hit) => hit.score > 0)
    .sort((x, y) => y.score - x.score || y.row.at - x.row.at || y.row.position - x.row.position)
    .slice(0, limit)
    .map((hit) => hit.row)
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
