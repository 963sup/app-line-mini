import { searchableSource } from '../../../../domain/intangible/conversation/media-evidence.ts'
import type {
  Conversation,
  ConversationSummary,
} from '../../../../domain/intangible/conversation/conversation.ts'
import { validCitation } from '../../../../domain/intangible/conversation/citation.ts'
import type { ConversationEvidenceStore } from '../../../ports/out/intangible/conversation/evidence-store.ts'
import { searchEvidence } from './search-evidence.ts'

/** Retain unmatched window media for questions that share no tokens with a transcript. */
export async function answerSources(
  record: Conversation,
  store: ConversationEvidenceStore,
  question: string,
) {
  if (record.evidenceSequence === undefined)
    return { record, versions: new Map<string, number>(), truncated: false }
  const { matches, truncated } = await searchEvidence(
    store,
    record.policy.id,
    question,
    10,
    record.policy,
  )
  const media = record.messages.filter(
    (m) => !matches.some((row) => row.id === m.id) && m.attachment && m.parsed?.state === 'ready',
  )
  return {
    record: { ...record, messages: [...matches, ...media] },
    versions: new Map(matches.map((row) => [row.id, row.version])),
    truncated,
  }
}

/** Re-read selected history only after current management, policy and binding are verified. */
export async function confirmAnswer(
  current: Conversation,
  store: ConversationEvidenceStore,
  summary: ConversationSummary,
  versions: Map<string, number>,
) {
  const ids = [
    ...new Set(summary.topics.flatMap((t) => t.sources).filter((id) => versions.has(id))),
  ]
  const rows = ids.length ? await store.load(current.policy.id, ids) : []
  const topics = summary.topics.map(({ title, detail, sources, quotes }) => {
    if (
      !quotes?.length ||
      quotes.length > 5 ||
      sources.some((id) => !quotes.some((q) => q.id === id))
    )
      throw Error('缺少來源引文')
    const citations = quotes.map(({ id, quote }) => {
      if (!sources.includes(id)) throw Error('未知來源引文')
      const row = rows.find((r) => r.id === id)
      const message = current.messages.find((m) => m.id === id)
      const text = message?.attachment
        ? current.policy.processAttachmentContent &&
          current.policy.includeMediaInAnswers &&
          message.parsed?.state === 'ready'
          ? message.parsed.text
          : undefined
        : message?.text
      const source = versions.has(id)
        ? row
          ? searchableSource(row, current.policy)
          : undefined
        : message && text
          ? { id, at: message.at, text, version: current.revision }
          : undefined
      if (!source) throw Error('來源失效')
      const citation = {
        policyId: current.policy.id,
        id,
        quote,
        at: source.at,
        version: versions.get(id) ?? current.revision,
      }
      if (!validCitation(citation, current.policy.id, source)) throw Error('來源版本或引文不符')
      return citation
    })
    return { title, detail, sources, citations }
  })
  return { ...summary, topics, answerRevision: current.revision }
}
